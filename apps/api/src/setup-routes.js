// What a person needs to start from the screens alone: demo data and named accounts.
const express = require('express');
const { demoBundle, NAMES } = require('../../../packages/core/fixture/demo.js');
const { addAccount } = require('./accounts.js');

function setupRouter(db, sharedName) {
  const router = express.Router();
  const admin = (req, res, next) => (res.locals.roles.includes('admin')
    ? next() : void res.status(403).json({ error: 'Only an admin can manage users' }));

  // Returns the bundle; the screen sends it to the usual import. Names already loaded are kept.
  router.post('/api/demo-bundle', async (_req, res) => {
    await db.query(
      `INSERT INTO concept (system, code, display)
       SELECT system, code, display FROM jsonb_to_recordset($1) AS c(system text, code text, display text)
       ON CONFLICT (system, code) DO NOTHING`, [JSON.stringify(NAMES)]);
    res.json({ bundle: demoBundle() });
  });

  router.get('/api/users', admin, async (_req, res) => {
    const { rows } = await db.query(
      `SELECT u.subject AS name, r.role, u.active FROM app_user u JOIN user_role r ON r.user_id = u.id
       WHERE u.issuer = 'local' ORDER BY u.subject`);
    res.json({ users: rows });
  });

  router.post('/api/users', admin, express.json({ limit: '2kb' }), async (req, res) => {
    const { name, role, password } = req.body ?? {};
    try {
      await addAccount(db, { name, role, password }, sharedName);
    } catch (error) {
      if (error.code === '23505') return void res.status(409).json({ error: 'That name is taken' });
      if (error.code) throw error; // a database fault, not something the person typed
      return void res.status(400).json({ error: error.message });
    }
    res.locals.auditDetail = { account: name, role };
    res.status(201).json({ name, role });
  });

  return router;
}

module.exports = { setupRouter };
