const pool = require('../db/pool');
const logger = require('./logger');

async function writeAudit({ actorId = null, action, entityType, entityId = null, meta = {} }) {
  try {
    await pool.query(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, meta)
       VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [actorId, action, entityType, entityId, JSON.stringify(meta)]
    );
  } catch (err) {
    logger.warn({ err: err.message, action }, 'audit write failed');
  }
}

module.exports = { writeAudit };
