async function writeAudit(db, line) {
  await db.query(
    'INSERT INTO vrp_audit_log (user_name, method, route, status, address, detail) VALUES ($1, $2, $3, $4, $5, $6)',
    [line.user, line.method, line.route, line.status, line.address, line.detail ? JSON.stringify(line.detail) : null],
  );
}

// Writes one line for every request after this point. A JSON answer is sent only once its line is saved.
// A route says what was looked at with res.locals.auditDetail (ids and counts only, never patient data).
function audit(db) {
  return (req, res, next) => {
    let started = false;
    const write = () => {
      started = true;
      return writeAudit(db, {
        user: res.locals.user ?? null,
        method: req.method,
        route: req.route ? String(req.route.path) : '(no route)',
        status: res.statusCode,
        address: req.ip ?? null,
        detail: res.locals.auditDetail,
      });
    };
    const send = res.json.bind(res);
    res.json = (body) => {
      if (started) return send(body);
      write().then(
        () => send(body),
        (error) => {
          console.error(`Audit write failed: ${error.message}`);
          res.removeHeader('set-cookie');
          res.status(500);
          send({ error: 'Something went wrong' });
        },
      );
      return res;
    };
    // Answers that do not use res.json are still recorded, after sending.
    res.on('finish', () => {
      if (!started) write().catch((error) => console.error(`Audit write failed: ${error.message}`));
    });
    next();
  };
}

module.exports = { writeAudit, audit };
