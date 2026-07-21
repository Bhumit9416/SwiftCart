const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db/pool');
const config = require('../config');
const { createError } = require('../middleware/errorHandler');

function signToken(user) {
  return jwt.sign(
    { email: user.email, role: user.role },
    config.jwt.secret,
    { subject: user.id, expiresIn: config.jwt.expiresIn }
  );
}

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.full_name,
    role: user.role,
    createdAt: user.created_at,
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
    return { user: publicUser(user), token: signToken(user) };
  } catch (err) {
    if (err.code === '23505') {
      throw createError(409, 'Email already registered');
    }
    throw err;
  }
}

async function login({ email, password }) {
  if (!email || !password) {
    throw createError(400, 'email and password are required');
  }

  const { rows } = await pool.query(
    `SELECT id, email, full_name, role, password_hash, created_at
     FROM users WHERE email = $1`,
    [email.toLowerCase().trim()]
  );
  const user = rows[0];
  if (!user) {
    throw createError(401, 'Invalid credentials');
  }

  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) {
    throw createError(401, 'Invalid credentials');
  }

  return { user: publicUser(user), token: signToken(user) };
}

module.exports = { register, login };
