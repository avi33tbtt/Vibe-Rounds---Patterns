const express = require('express');
const { join } = require('node:path');
const { assessRouter } = require('./ai-assess.js');
const { questionRouter } = require('./ai-question.js');
const { summaryRouter } = require('./ai-summary.js');
const { agentLedgerRouter } = require('./agent-ledger.js');
const { agentStartRouter } = require('./agent-loop.js');
const { agentRunRouter } = require('./agent-run.js');
const { triageRouter } = require('./ai-triage.js');
const { aiRouter } = require('./ai-settings.js');
const { audit } = require('./audit.js');
const { authRouter } = require('./auth.js');
const { batchRouter } = require('./batch-routes.js');
const { deleteRouter } = require('./batch-delete.js');
const { ganttRouter } = require('./journey-gantt.js');
const { journeyBuildRouter } = require('./journey-build.js');
const { journeyTrackRunRouter } = require('./journey-track-run.js');
const { journeyTracksRouter } = require('./journey-tracks.js');
const { journeyChecksRouter } = require('./journey-checks.js');
const { journeyCompareRouter } = require('./journey-compare.js');
const { journeyChatRouter } = require('./journey-chat.js');
const { jobRouter } = require('./job-routes.js');
const { methodRouter } = require('./method-routes.js');
const { patternRouter } = require('./pattern-routes.js');
const { reviewRouter } = require('./review-routes.js');
const { setupRouter } = require('./setup-routes.js');
const { viewRouter } = require('./view-routes.js');

const noDb = { db: { query: async () => { throw new Error('No database'); } } };

// Made by `npm run web:build`. The files hold no data, so they are served without sign-in.
const WEB = join(__dirname, '../../web/dist');

function createApp(auth = noDb, webDir = WEB) {
  const app = express();
  app.disable('x-powered-by');
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });
  app.use(express.static(webDir));
  app.use(audit(auth.db)); // every request below is recorded; health holds no data
  app.use(authRouter(auth)); // routes below this line need a session
  app.use(jobRouter(auth.db));
  app.use(batchRouter(auth.db));
  app.use(deleteRouter(auth.db));
  app.use(viewRouter(auth.db));
  app.use(patternRouter(auth.db));
  app.use(methodRouter(auth.db));
  app.use(reviewRouter(auth.db));
  app.use(aiRouter(auth.db));
  app.use(setupRouter(auth.db, auth.username));
  app.use(assessRouter(auth.db));
  app.use(triageRouter(auth.db));
  app.use(questionRouter(auth.db));
  app.use(summaryRouter(auth.db));
  app.use(ganttRouter(auth.db));
  app.use(journeyBuildRouter(auth.db));
  app.use(journeyChatRouter(auth.db));
  app.use(journeyCompareRouter(auth.db));
  app.use(journeyChecksRouter(auth.db));
  app.use(journeyTracksRouter(auth.db));
  app.use(journeyTrackRunRouter(auth.db));
  app.use(agentRunRouter(auth.db));
  app.use(agentStartRouter(auth.db));
  app.use(agentLedgerRouter(auth.db));
  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });
  app.use((error, req, res, _next) => {
    const status = error.status && error.status < 500 ? error.status : 500;
    if (status === 500) console.error(`${req.method} ${req.route?.path ?? '(no route)'}: ${error.message}`);
    res.status(status).json({ error: status === 500 ? 'Something went wrong' : 'Bad request' });
  });
  return app;
}

module.exports = { createApp };
