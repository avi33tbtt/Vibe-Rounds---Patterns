# Real-use policy: draft skeleton (row P0.5)

Status: **questions only, no answers.** Written 2026-12-21. This file does not give legal or regulatory advice and does not decide any of the questions below. They need qualified legal, privacy and clinical-governance advisers. Until the policy is answered and accepted (row P1.11), the product runs on synthetic data only (plan §6).

How to use it: advisers answer each question in the right-hand column; Avinash accepts the finished policy; the accepted text becomes a new ND row and replaces this file.

"Fixed already" lists what accepted decisions already settle, so advisers do not re-decide it.

## 1. Intended use and what it is not

- Fixed already: association only, never cause (ND-1); no diagnosis or treatment advice, no unvalidated risk prediction, no alerts, no chatbot (ND-25).
- Questions: What is the product for, in one sentence (research, quality improvement, clinical decision support)? Who may use it, and for what? Which uses are banned in the contract and the screens? What disclaimer wording is shown, and where?
- Answers: advisers and Vibe Rounds. Blocks: any real data.

## 2. Regulatory status

- Questions: In each market you plan to sell or run in, is the product a medical device or software with a medical purpose? What follows if yes (quality system, clinical evidence, registration, post-market duties)? Does the intended use in section 1 keep it outside, and how is that shown? Do AI features change the answer?
- Answers: regulatory counsel per market. Blocks: any sale or clinical-setting use; phase P8.

## 3. Data sources, consent and legal basis

- Questions: Which data sources may be imported (hospital, registry, research dataset, synthetic)? For each: who is the data controller, what is the legal basis, what consent or waiver applies, is there an ethics approval, what do the data-use agreements allow? Is secondary use for pattern finding covered? Is cross-border transfer involved?
- Answers: privacy counsel and the data owner. Blocks: the first real import (row P2.1 stays on synthetic data until then).

## 4. De-identification and re-identification risk

- Fixed already: removing ids is not de-identification (ND-7); counts under 5 hidden (ND-2); case-level export needs governance approval and expert review (ND-22).
- Questions: What standard defines "de-identified" for each market? Which method and expert determination apply? Is the threshold of 5 enough for each data source, or does a source need a higher one? How are free text, rare conditions, dates and sensitive classes (criminal record, violence, abuse, substance use, pregnancy loss, contraception) handled? Who may see them, and are they masked in population views and exports?
- Answers: privacy counsel, a qualified expert. Blocks: real import, any sharing (P7). Sensitive-class handling is the product's requirement R12.

## 5. Hosting, location and transfer

- Fixed already: one organisation per deployment, three separate environments, secrets store, region fixed per deployment (ND-9).
- Questions: In which country or region may each data source be stored and processed? Who may be the hosting provider, and what contract terms are needed? Are customer-hosted deployments allowed for some sources? What happens when a model provider is outside that region (section 8)?
- Answers: counsel and the data owner. Blocks: choosing production hosting (P8).

## 6. Retention, deletion and backups

- Fixed already: only an admin deletes, after a plan and a typed confirmation; masked evidence stays; tombstone kept (ND-23); append-only history (ND-4).
- Questions: How long may imported data be kept? What triggers deletion (end of project, request, contract end)? Do backups and logs holding derived counts fall under deletion, and when do they expire? Can masked pattern evidence stay after the source data is deleted?
- Answers: counsel and the data owner. Blocks: real import; the backup design (P8).

## 7. Access control, audit and sign-in

- Fixed already: one account per person, multi-factor for admin and reviewer, server-side sessions, emergency admin path (ND-10); audited views (ND-7); second reviewer (ND-24).
- Questions: Who may be granted each role, and who approves it? How often are accounts reviewed? How long are audit logs kept, who may read them, and are patients or data owners entitled to see access records? Do any roles need a background check or training first?
- Answers: Vibe Rounds governance and counsel. Blocks: P1.4 role design; production.

## 8. AI features

- Fixed already: off by default; names, codes or aggregates only; schema check; unverified labels; audit (ND-21).
- Questions: May any model provider receive even names and codes? Under what contract (no training on inputs, retention, region)? Who holds the key and pays? Is a model's output allowed in any report that leaves the app, and with what label? Who is accountable for AI-assisted content?
- Answers: counsel, Vibe Rounds, clinical governance. Blocks: phase P6.

## 9. Clinical content and review

- Fixed already: demo content until approved (ND-6); content owner is Vibe Rounds (P0.6); three separate statuses (ND-3).
- Questions: Who signs off code lists, class rules, thresholds, wording and prompts, and by what process? What does "Human Verified" mean legally and clinically, and what is it not? What qualifications must a reviewer have? How are disagreements and corrections recorded?
- Answers: clinical governance and Vibe Rounds. Blocks: moving any content out of "demo".

## 10. Sharing and publication

- Fixed already: package file only, pattern-only default, manifest and checksums (ND-22).
- Questions: Who may export, and who approves? Are aggregate packages allowed for each source? May a pattern be cited publicly? What attribution, licence and disclaimer go with a package?
- Answers: counsel and data owners. Blocks: phase P7.

## 11. Incidents and complaints

- Questions: What counts as an incident (wrong count shown, leak, wrong-class display, model misuse)? Who is told, how fast, and by whom (regulator, data owner, customer)? How is a defect in a published pattern corrected and the earlier users told? Who is the contact for complaints?
- Answers: counsel and Vibe Rounds operations. Blocks: production.

## 12. Sign-off

- Questions: Who signs the policy for Vibe Rounds? Who for each data owner? How often is it reviewed? What triggers an early review (new market, new data source, new AI feature)?
- Answers: Avinash with advisers.

## Summary of gates

| Gate | Needs sections |
|------|----------------|
| First real import | 1, 3, 4, 5, 6 |
| AI features on real data | 8, 9 |
| Sharing | 4, 10 |
| Production use | 2, 5, 7, 11, 12 |
