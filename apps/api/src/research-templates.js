// The research template library (row P16.5).
const express = require('express');
const { BUILT_IN } = require('../../../packages/core/research/builtins.js');
const { cleanTemplate } = require('../../../packages/core/research/template.js');

const builtIn = () => BUILT_IN.map((t) => ({ ...cleanTemplate(t), own: false }));

function templateRouter() {
  const router = express.Router();
  router.get('/api/research/templates', async (_req, res) => {
    res.json({ templates: builtIn() });
  });
  return router;
}

module.exports = { templateRouter };
