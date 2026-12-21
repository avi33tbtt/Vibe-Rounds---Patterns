// Loads the synthetic fixture. `npm run fixture` prints it as a FHIR Bundle (JSON).
const { buildFixture } = require('./syn001.js');

function loadFixture(bundle = buildFixture()) {
  const resources = bundle.entry.map((e) => e.resource);
  const ids = new Set();
  const patients = new Set(resources.filter((r) => r.resourceType === 'Patient').map((r) => `Patient/${r.id}`));
  for (const r of resources) {
    const key = `${r.resourceType}/${r.id}`;
    if (ids.has(key)) throw new Error(`Two resources share the id ${key}`);
    ids.add(key);
    if (r.resourceType === 'Patient') continue;
    const owner = (r.subject ?? r.patient);
    if (!owner?.reference || !patients.has(owner.reference)) throw new Error(`${key} has no patient in the bundle`);
  }
  return resources;
}

if (require.main === module) {
  const bundle = buildFixture();
  loadFixture(bundle);
  console.log(JSON.stringify(bundle, null, 2));
}

module.exports = { loadFixture };
