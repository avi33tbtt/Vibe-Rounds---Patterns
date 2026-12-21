import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { checkSizes, done, next } from './tracker.js';

test('the repository tracker files are within the size budget', () => {
  assert.deepEqual(checkSizes(fileURLToPath(new URL('..', import.meta.url))), []);
});

test('next respects needs; done removes the row and its split parent', () => {
  const root = mkdtempSync(join(tmpdir(), 'tracker-'));
  try {
    mkdirSync(join(root, 'tracker'));
    writeFileSync(join(root, 'TRACKER.md'), '- Last delivered: x.\n- **Next row: P1.1a**\n| P1 | A | `tracker/a.md` | OPEN | 3 | 0 |\n');
    writeFileSync(join(root, 'tracker/a.md'),
      '| P1.2 | Later | S | P1.1 | x | TODO |\n| P1.1 | Big | M | | x | SPLIT |\n| P1.1a | Part | S | | x | TODO |\n');
    assert.equal(next(root)?.id, 'P1.1a');
    assert.throws(() => done(root, 'P1.1', 'no'), /No open row/);
    assert.equal(done(root, 'P1.1a', 'Built.', '2026-01-01'), 'P1.2');
    assert.equal(readFileSync(join(root, 'tracker/a.md'), 'utf8'), '| P1.2 | Later | S | P1.1 | x | TODO |\n');
    assert.match(readFileSync(join(root, 'TRACKER.md'), 'utf8'), /Next row: P1\.2\*\*\n.*\| 1 \|/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
