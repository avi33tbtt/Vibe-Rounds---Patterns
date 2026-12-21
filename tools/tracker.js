// Tracker helper (row P1.10): node tools/tracker.js next | status | done <id> "note" | check-sizes
/* global console */
import { appendFileSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

const INDEX = 'TRACKER.md';
const PHASE = /^\| (P\d+) \|[^|]*\| `([^`]+)` \| (\w+) \|/gm;

const read = (root, file) => readFileSync(join(root, file), 'utf8');

function phases(root) {
  return [...read(root, INDEX).matchAll(PHASE)].map(([, name, file, state]) => {
    const rows = read(root, file).split('\n').filter((l) => /^\| P\d+\.\d+[a-z]? \|/.test(l)).map((line) => {
      const [, id, title, size, needs, , status] = line.split('|').map((c) => c.trim());
      return { id, title, size, needs: needs.match(/P\d+\.\d+[a-z]?/g) ?? [], status, line };
    });
    return { name, file, state, rows };
  });
}

// A need is met when no live row has that id or a child of it (rule 3).
export function next(root) {
  const all = phases(root);
  const live = all.flatMap((p) => p.rows).filter((r) => r.status !== 'DONE').map((r) => r.id);
  const met = (need) => !live.some((id) => id === need || id.replace(/[a-z]$/, '') === need);
  return all.filter((p) => p.state === 'OPEN').flatMap((p) => p.rows)
    .find((r) => r.status === 'TODO' && !r.title.includes('(YOU)') && r.needs.every(met));
}

export function status(root) {
  return phases(root).map((p) => `${p.name} ${p.state}: ${p.rows.filter((r) => r.status !== 'DONE').length} live rows`);
}

export function done(root, id, note, date = new Date().toISOString().slice(0, 10)) {
  const phase = phases(root).find((p) => p.rows.some((r) => r.id === id));
  const row = phase?.rows.find((r) => r.id === id);
  if (!row || row.status !== 'TODO' && row.status !== 'IN PROGRESS') throw new Error(`No open row ${id}`);
  if (row.title.includes('(YOU)')) throw new Error(`${id} is the owner's row`);
  if (phase.state !== 'OPEN') throw new Error(`Phase ${phase.name} is ${phase.state}`);
  if (!note?.trim()) throw new Error('A note is needed');
  const drop = [row];
  // The last child takes its SPLIT parent with it.
  const parent = id.replace(/[a-z]$/, '');
  if (parent !== id && !phase.rows.some((r) => r.id !== id && r.id !== parent && r.id.replace(/[a-z]$/, '') === parent)) {
    drop.push(...phase.rows.filter((r) => r.id === parent && r.status === 'SPLIT'));
  }
  const entry = (following) => `${date} ${id} ${note.trim()} Next: ${following}.`;
  if (entry('P00.00a').length > 200) throw new Error('The log line would pass 200 characters');

  const lines = read(root, phase.file).split('\n').filter((l) => !drop.some((r) => r.line === l));
  writeFileSync(join(root, phase.file), lines.join('\n'));
  const following = next(root)?.id ?? 'none';
  const count = phase.rows.length - drop.length;
  writeFileSync(join(root, INDEX), read(root, INDEX)
    .replace(new RegExp(`^(\\| ${phase.name} \\|[^|]*\\|[^|]*\\| \\w+ \\| )\\d+`, 'm'), `$1${count}`)
    .replace(/^- Last delivered:.*$/m, `- Last delivered: ${id}.`)
    .replace(/\*\*Next row: [^*]+\*\*( \([^)]*\))?/, `**Next row: ${following}**`));
  appendFileSync(join(root, 'tracker/LOG.md'), `${entry(following)}\n`);
  return following;
}

// The size budget in TRACKER.md, in KB of 1024 bytes.
export function checkSizes(root) {
  const list = (dir, match) => readdirSync(join(root, dir)).filter((n) => match.test(n)).map((n) => `${dir}/${n}`);
  const budget = [
    [INDEX, 5], ['plan.md', 2.5],
    ...list('plan', /\.md$/).map((f) => [f, 5]),
    ...list('tracker', /^PHASE-.*\.md$/).map((f) => [f, 4]),
  ];
  return budget.flatMap(([file, kb]) => {
    const size = statSync(join(root, file)).size;
    return size > kb * 1024 ? [`${file} is ${size} bytes, over ${kb} KB`] : [];
  });
}

function main([command, id, note]) {
  const root = process.cwd();
  if (command === 'next') {
    const row = next(root);
    console.log(row ? `${row.id} (${row.size}) ${row.title}` : 'No row is ready');
  } else if (command === 'status') console.log(status(root).join('\n'));
  else if (command === 'done') console.log(`Next: ${done(root, id, note)}`);
  else if (command === 'check-sizes') {
    const over = checkSizes(root);
    console.log(over.join('\n') || 'All files are within budget');
    if (over.length) process.exitCode = 1;
  } else throw new Error('Use: next | status | done <id> "note" | check-sizes');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
