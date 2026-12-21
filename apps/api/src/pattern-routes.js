const express = require('express');
const { definePattern } = require('../../../packages/core/patterns/definition.js');

// Patterns belong to the person who made them; anyone else gets "not found".
function patternRouter(db) {
  const router = express.Router();
  const body = express.json({ limit: '4kb' });
  const read = (req, res) => {
    try {
      return definePattern(req.body?.definition);
    } catch (error) {
      res.status(400).json({ error: error.message });
      return null;
    }
  };

  router.get('/api/patterns', async (_req, res) => {
    const { rows } = await db.query(
      `SELECT p.id, p.name, v.version, v.definition, v.hash FROM pattern p
       JOIN pattern_version v ON v.pattern_id = p.id WHERE p.owner = $1 ORDER BY p.id, v.version`,
      [res.locals.user]);
    res.json({ patterns: rows });
  });

  router.post('/api/patterns', body, async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name || name.length > 120) return void res.status(400).json({ error: 'name needs 1 to 120 characters' });
    const made = read(req, res);
    if (!made) return;
    // One statement, so a pattern never exists without its first version.
    const { rows } = await db.query(
      `WITH p AS (INSERT INTO pattern (owner, name) VALUES ($1, $2) RETURNING id)
       INSERT INTO pattern_version (pattern_id, version, definition, hash)
       SELECT id, 1, $3, $4 FROM p RETURNING pattern_id AS id, version, hash`,
      [res.locals.user, name, JSON.stringify(made.definition), made.hash]);
    res.locals.auditDetail = { pattern: rows[0].id, version: 1 };
    res.status(201).json(rows[0]);
  });

  router.post('/api/patterns/:id/versions', body, async (req, res) => {
    const id = /^[1-9]\d{0,17}$/.test(req.params.id) ? req.params.id : null;
    const { rows: found } = id
      ? await db.query('SELECT 1 FROM pattern WHERE id = $1 AND owner = $2', [id, res.locals.user]) : { rows: [] };
    if (!found.length) return void res.status(404).json({ error: 'No such pattern' });
    const made = read(req, res);
    if (!made) return;
    try {
      const { rows } = await db.query(
        `INSERT INTO pattern_version (pattern_id, version, definition, hash)
         SELECT $1, max(version) + 1, $2, $3 FROM pattern_version WHERE pattern_id = $1
         RETURNING pattern_id AS id, version, hash`,
        [id, JSON.stringify(made.definition), made.hash]);
      res.locals.auditDetail = { pattern: id, version: rows[0].version };
      res.status(201).json(rows[0]);
    } catch (error) {
      if (error.code !== '23505') throw error;
      res.status(409).json({ error: 'This definition is already a version, or another save got there first' });
    }
  });

  return router;
}

module.exports = { patternRouter };
