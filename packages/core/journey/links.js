// The links of a journey, each with its source, never merged (ND-61). Pure.
// DEMO VALUE, NOT APPROVED (ND-6): the window for a link "by date".
const WINDOW_DAYS = 90;
const DAY = 86_400_000;

const keyOf = (x) => `${x.system}|${x.code}`;

// First dated day of each element among the sent events.
function firstDays(sent) {
  const first = new Map();
  for (const e of sent) {
    const day = e.date && Date.parse(e.date) / DAY;
    if (day !== null && !(first.get(keyOf(e)) <= day)) first.set(keyOf(e), day);
  }
  return first;
}

// reasons: [{ from: { system, code }, to: { system, code } }] as recorded in the source file.
// sections: the checked journey sections. Returns [{ from, to, source }], from and to as element keys.
function linksOfJourney({ sent, reasons = [], sections }) {
  const first = firstDays(sent);
  const shown = new Set(sent.map(keyOf));
  const diagnoses = (sections.diagnoses?.diagnoses ?? []).map((d) => keyOf(sent[d.ref - 1]));
  const links = new Map();
  const add = (from, to, source) => links.set(`${from} ${to} ${source}`, { from, to, source });
  for (const r of reasons) {
    if (shown.has(keyOf(r.from)) && shown.has(keyOf(r.to))) add(keyOf(r.from), keyOf(r.to), 'recorded in the file');
  }
  for (const x of [...sections.medicines?.medicines ?? [], ...sections.labs?.labs ?? []]) {
    const from = keyOf(sent[x.ref - 1]);
    for (const ref of x.forRefs) add(from, keyOf(sent[ref - 1]), 'suggested by a model');
    for (const to of new Set(diagnoses)) {
      const gap = first.get(from) - first.get(to);
      if (gap >= 0 && gap <= WINDOW_DAYS) add(from, to, 'by date');
    }
  }
  return [...links.values()];
}

module.exports = { linksOfJourney, WINDOW_DAYS };
