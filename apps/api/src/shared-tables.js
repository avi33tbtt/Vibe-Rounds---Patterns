// Per-batch tables shared with the other VibeRounds apps (ND-29).
// Copied from Vibe-Rounds---CIO-Lite (routes-import.js and schema.js); keep the columns the same.
const batchTablesSql = (s) => `
CREATE TABLE IF NOT EXISTS fhir_patient_${s} (
  id SERIAL PRIMARY KEY,
  fhir_resource_id VARCHAR(255) UNIQUE NOT NULL,
  fhir_resource_type VARCHAR(50) NOT NULL DEFAULT 'Patient',
  patient_id VARCHAR(255) NOT NULL,
  gender VARCHAR(50),
  birth_date DATE,
  address JSONB,
  json_content JSONB,
  imported_at TIMESTAMP DEFAULT NOW(),
  ingestion_batch_id VARCHAR(255)
);
CREATE TABLE IF NOT EXISTS fhir_encounter_${s} (
  id SERIAL PRIMARY KEY,
  fhir_resource_id VARCHAR(255) UNIQUE NOT NULL,
  fhir_resource_type VARCHAR(50) NOT NULL DEFAULT 'Encounter',
  patient_id VARCHAR(255) NOT NULL,
  encounter_type VARCHAR(50),
  start_date TIMESTAMP,
  end_date TIMESTAMP,
  json_content JSONB,
  imported_at TIMESTAMP DEFAULT NOW(),
  ingestion_batch_id VARCHAR(255)
);
CREATE TABLE IF NOT EXISTS fhir_observation_${s} (
  id SERIAL PRIMARY KEY,
  fhir_resource_id VARCHAR(255) UNIQUE NOT NULL,
  fhir_resource_type VARCHAR(50) NOT NULL DEFAULT 'Observation',
  patient_id VARCHAR(255) NOT NULL,
  code VARCHAR(50),
  code_system VARCHAR(255),
  value NUMERIC,
  unit VARCHAR(50),
  effective_date TIMESTAMP,
  json_content JSONB,
  imported_at TIMESTAMP DEFAULT NOW(),
  ingestion_batch_id VARCHAR(255)
);
CREATE TABLE IF NOT EXISTS fhir_diagnosis_${s} (
  id SERIAL PRIMARY KEY,
  fhir_resource_id VARCHAR(255) UNIQUE NOT NULL,
  fhir_resource_type VARCHAR(50) NOT NULL DEFAULT 'Condition',
  patient_id VARCHAR(255) NOT NULL,
  code VARCHAR(50),
  code_system VARCHAR(255),
  onset_date DATE,
  json_content JSONB,
  imported_at TIMESTAMP DEFAULT NOW(),
  ingestion_batch_id VARCHAR(255)
);
CREATE TABLE IF NOT EXISTS fhir_procedure_${s} (
  id SERIAL PRIMARY KEY,
  fhir_resource_id VARCHAR(255) UNIQUE NOT NULL,
  fhir_resource_type VARCHAR(50) NOT NULL DEFAULT 'Procedure',
  patient_id VARCHAR(255) NOT NULL,
  code VARCHAR(50),
  performed_date TIMESTAMP,
  json_content JSONB,
  imported_at TIMESTAMP DEFAULT NOW(),
  ingestion_batch_id VARCHAR(255)
);
CREATE TABLE IF NOT EXISTS fhir_immunization_${s} (
  id SERIAL PRIMARY KEY,
  fhir_resource_id VARCHAR(255) UNIQUE NOT NULL,
  fhir_resource_type VARCHAR(50) NOT NULL DEFAULT 'Immunization',
  patient_id VARCHAR(255) NOT NULL,
  vaccine_code VARCHAR(50),
  occurrence_date TIMESTAMP,
  json_content JSONB,
  imported_at TIMESTAMP DEFAULT NOW(),
  ingestion_batch_id VARCHAR(255)
);
CREATE TABLE IF NOT EXISTS fhir_medication_${s} (
  id SERIAL PRIMARY KEY,
  fhir_resource_id VARCHAR(255) UNIQUE NOT NULL,
  fhir_resource_type VARCHAR(50) NOT NULL DEFAULT 'MedicationStatement',
  patient_id VARCHAR(255) NOT NULL,
  medication_code VARCHAR(50),
  prescribed_date TIMESTAMP,
  json_content JSONB,
  imported_at TIMESTAMP DEFAULT NOW(),
  ingestion_batch_id VARCHAR(255)
);
CREATE TABLE IF NOT EXISTS fhir_allergy_${s} (
  id SERIAL PRIMARY KEY,
  fhir_resource_id VARCHAR(255) UNIQUE NOT NULL,
  fhir_resource_type VARCHAR(50) NOT NULL DEFAULT 'AllergyIntolerance',
  patient_id VARCHAR(255) NOT NULL,
  substance VARCHAR(255),
  reaction VARCHAR(255),
  severity VARCHAR(50),
  json_content JSONB,
  imported_at TIMESTAMP DEFAULT NOW(),
  ingestion_batch_id VARCHAR(255)
);
CREATE TABLE IF NOT EXISTS fhir_organization_${s} (
      id SERIAL PRIMARY KEY, fhir_resource_id VARCHAR(255) UNIQUE NOT NULL, name TEXT, city VARCHAR(255),
      state VARCHAR(50), zip VARCHAR(20), phone VARCHAR(50), json_content JSONB, ingestion_batch_id VARCHAR(255));
CREATE TABLE IF NOT EXISTS fhir_coverage_${s} (
          id SERIAL PRIMARY KEY,
          fhir_resource_id VARCHAR(255) UNIQUE NOT NULL,
          fhir_resource_type VARCHAR(50) NOT NULL DEFAULT 'Coverage',
          patient_id VARCHAR(255) NOT NULL,
          status VARCHAR(50),
          payer_type_code VARCHAR(100),
          payer_type_system VARCHAR(255),
          payer_name VARCHAR(255),
          plan_name VARCHAR(255),
          period_start DATE,
          period_end DATE,
          json_content JSONB,
          ingestion_batch_id VARCHAR(255),
          imported_at TIMESTAMP DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS fhir_eob_${s} (
          id SERIAL PRIMARY KEY,
          fhir_resource_id VARCHAR(255) UNIQUE NOT NULL,
          fhir_resource_type VARCHAR(50) NOT NULL DEFAULT 'ExplanationOfBenefit',
          patient_id VARCHAR(255) NOT NULL,
          encounter_id VARCHAR(255),
          claim_type VARCHAR(20),
          status VARCHAR(50),
          outcome VARCHAR(50),
          service_start TIMESTAMP,
          service_end TIMESTAMP,
          payer_type_code VARCHAR(100),
          billed_amount NUMERIC,
          allowed_amount NUMERIC,
          paid_amount NUMERIC,
          patient_amount NUMERIC,
          currency VARCHAR(10),
          json_content JSONB,
          ingestion_batch_id VARCHAR(255),
          imported_at TIMESTAMP DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_fhir_${s}_coverage_patient_id ON fhir_coverage_${s}(patient_id);
        CREATE INDEX IF NOT EXISTS idx_fhir_${s}_coverage_batch ON fhir_coverage_${s}(ingestion_batch_id);
        CREATE INDEX IF NOT EXISTS idx_fhir_${s}_eob_patient_id ON fhir_eob_${s}(patient_id);
        CREATE INDEX IF NOT EXISTS idx_fhir_${s}_eob_batch ON fhir_eob_${s}(ingestion_batch_id);
${["patient","encounter","observation","diagnosis","procedure","immunization","medication","allergy"]
  .map((t) => `CREATE INDEX IF NOT EXISTS idx_${t}_${s}_pid ON fhir_${t}_${s}(patient_id);`).join('\n')}
`;

const batchTableNames = (s) => [...batchTablesSql(s).matchAll(/CREATE TABLE IF NOT EXISTS (\w+)/g)].map((m) => m[1]);

module.exports = { batchTablesSql, batchTableNames };
