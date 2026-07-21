const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db/pool');
const config = require('../config');
const { createError } = require('../middleware/errorHandler');
const { writeAudit } = require('../utils/audit');

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.full_name,
    role: user.role,
    createdAt: user.created_at,
  };
}

function signAccessToken(user) {
  return jwt.sign(
    { email: user.email, role: user.role, type: 'access' },
    config.jwt.secret,
    { subject: user.id, expiresIn: config.jwt.expiresIn }
  );
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function issueRefreshToken(userId) {
  const raw = crypto.randomBytes(48).toString('hex');
  const tokenHash = hashToken(raw);
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  await pool.query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, $3)`,
    [userId, tokenHash, expiresAt.toISOString()]
  );
  return raw;
}

async function authPayload(user) {
  const accessToken = signAccessToken(user);
  const refreshToken = await issueRefreshToken(user.id);
  return {
    user: publicUser(user),
    token: accessToken,
    accessToken,
    refreshToken,
    tokenType: 'Bearer',
    expiresIn: config.jwt.expiresIn,
  };
}

async function register({ email, password, fullName }) {
  if (!email || !password || !fullName) {
    throw createError(400, 'email, password, and fullName are required');
  }
  if (password.length < 8) {
    throw createError(400, 'password must be at least 8 characters');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  try {
    const { rows } = await pool.query(
      `INSERT INTO users (email, password_hash, full_name, role)
       VALUES ($1, $2, $3, 'customer')
       RETURNING id, email, full_name, role, created_at`,
      [email.toLowerCase().trim(), passwordHash, fullName.trim()]
    );
    const user = rows[0];
    await writeAudit({
      actorId: user.id,
      action: 'user.register',
      entityType: 'user',
      entityId: user.id,
    });
    return authPayload(user);
  } catch (err) {
    if (err.code === '23505') throw createError(409, 'Email already registered');
    throw err;
  }
}

async function login({ email, password }) {
  if (!email || !password) throw createError(400, 'email and password are required');

  const { rows } = await pool.query(
    `SELECT id, email, full_name, role, password_hash, created_at
     FROM users WHERE email = $1`,
    [email.toLowerCase().trim()]
  );
  const user = rows[0];
  if (!user) throw createError(401, 'Invalid credentials');

  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) throw createError(401, 'Invalid credentials');

  await writeAudit({
    actorId: user.id,
    action: 'user.login',
    entityType: 'user',
    entityId: user.id,
  });
  return authPayload(user);
}

async function refresh(refreshToken) {
  if (!refreshToken) throw createError(400, 'refreshToken is required');
  const tokenHash = hashToken(refreshToken);
  const { rows } = await pool.query(
    `SELECT rt.id, rt.user_id, rt.expires_at, rt.revoked_at,
            u.id AS uid, u.email, u.full_name, u.role, u.created_at
     FROM refresh_tokens rt
     JOIN users u ON u.id = rt.user_id
     WHERE rt.token_hash = $1`,
    [tokenHash]
  );
  const row = rows[0];
  if (!row || row.revoked_at || new Date(row.expires_at) < new Date()) {
    throw createError(401, 'Invalid refresh token');
  }

  await pool.query(`UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = $1`, [row.id]);
  return authPayload({
    id: row.uid,
    email: row.email,
    full_name: row.full_name,
    role: row.role,
    created_at: row.created_at,
  });
}

async function logout(refreshToken) {
  if (!refreshToken) return { ok: true };
  const tokenHash = hashToken(refreshToken);
  await pool.query(
    `UPDATE refresh_tokens SET revoked_at = NOW()
     WHERE token_hash = $1 AND revoked_at IS NULL`,
    [tokenHash]
  );
  return { ok: true };
}

async function me(userId) {
  const { rows } = await pool.query(
    `SELECT id, email, full_name, role, created_at FROM users WHERE id = $1`,
    [userId]
  );
  if (!rows[0]) throw createError(404, 'User not found');
  return publicUser(rows[0]);
}

module.exports = { register, login, refresh, logout, me };
