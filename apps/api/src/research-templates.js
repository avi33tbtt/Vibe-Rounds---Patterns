// The research template library (row P16.5) and a person's own templates (row P16.12).
const express = require('express');
const { BUILT_IN } = require('../../../packages/core/research/builtins.js');
const { cleanTemplate } = require('../../../packages/core/research/template.js');

const builtIn = () => BUILT_IN.map((t) => ({ ...cleanTemplate(t), own: false }));

// A built-in or one of the owner's own, by id and version.
async function templateFinder(db, owner) {
  const { rows } = await db.query('SELECT template FROM research_template WHERE owner = $1', [owner]);
  const all = [...builtIn(), ...rows.map((r) => r.template)];
  return (id, version) => {
    const found = all.find((t) => t.id === id && t.version === version);
    if (!found) return undefined;
    const { own: _, ...template } = found;
    return template;
  };
}

function templateRouter(db) {
  const router = express.Router();

  // Built-ins, then the latest version of each of the person's own.
  router.get('/api/research/templates', async (_req, res) => {
    const { rows } = await db.query(
      `SELECT DISTINCT ON (template_id) template FROM research_template WHERE owner = $1
       ORDER BY template_id, version DESC`, [res.locals.user]);
    res.json({ templates: [...builtIn(), ...rows.map((r) => ({ ...r.template, own: true }))] });
  });

  // Saves a template as the next version of its id. The server sets the version; a built-in id is never taken.
  router.post('/api/research/templates', express.json({ limit: '16kb' }), async (req, res) => {
    let template;
    try {
      template = cleanTemplate({ ...req.body?.template, version: 1 });
    } catch (error) {
      return void res.status(400).json({ error: error.message });
    }
    if (BUILT_IN.some((t) => t.id === template.id)) {
      return void res.status(400).json({ error: 'That name belongs to a built-in template' });
    }
    const { rows } = await db.query(
      `INSERT INTO research_template (owner, template_id, version, template)
       SELECT $1, $2, v, jsonb_set($3::jsonb, '{version}', to_jsonb(v))
       FROM (SELECT coalesce(max(version), 0) + 1 AS v FROM research_template WHERE owner = $1 AND template_id = $2) n
       ON CONFLICT DO NOTHING RETURNING version`, [res.locals.user, template.id, JSON.stringify(template)]);
    if (!rows.length) return void res.status(409).json({ error: 'Saved at the same moment elsewhere. Try again' });
    res.locals.auditDetail = { template: template.id, version: rows[0].version };
    res.status(201).json({ id: template.id, version: rows[0].version });
  });

  return router;
}

module.exports = { templateRouter, templateFinder };
