// Loads the synthetic fixture. `npm run fixture` prints it as a FHIR Bundle (JSON).
import { pathToFileURL } from 'node:url';
import { buildFixture, type Resource } from './syn001.ts';

type Bundle = { resourceType: string; entry: { resource: Resource }[] };

export function loadFixture(bundle: Bundle = buildFixture()): Resource[] {
  const resources = bundle.entry.map((e) => e.resource);
  const ids = new Set<string>();
  const patients = new Set(resources.filter((r) => r.resourceType === 'Patient').map((r) => `Patient/${r.id}`));
  for (const r of resources) {
    const key = `${r.resourceType}/${r.id}`;
    if (ids.has(key)) throw new Error(`Two resources share the id ${key}`);
    ids.add(key);
    if (r.resourceType === 'Patient') continue;
    const owner = (r.subject ?? r.patient) as { reference?: string } | undefined;
    if (!owner?.reference || !patients.has(owner.reference)) throw new Error(`${key} has no patient in the bundle`);
  }
  return resources;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const bundle = buildFixture();
  loadFixture(bundle);
  console.log(JSON.stringify(bundle, null, 2));
}
