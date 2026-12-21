import type { Request, Response, NextFunction } from 'express';
import type { Db } from './sessions.ts';

export type AuditLine = { user: string | null; method: string; route: string; status: number; address: string | null; detail?: object };

export async function writeAudit(db: Db, line: AuditLine): Promise<void> {
  await db.query(
    'INSERT INTO audit_log (user_name, method, route, status, address, detail) VALUES ($1, $2, $3, $4, $5, $6)',
    [line.user, line.method, line.route, line.status, line.address, line.detail ? JSON.stringify(line.detail) : null],
  );
}

// Writes one line for every request after this point. A JSON answer is sent only once its line is saved.
// A route says what was looked at with res.locals.auditDetail (ids and counts only, never patient data).
export function audit(db: Db) {
  return (req: Request, res: Response, next: NextFunction) => {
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
