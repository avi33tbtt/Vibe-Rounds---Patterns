# Plan: what the experiment taught (section 3)

## 3. What the experiment taught

| Area | Experiment | Product direction (proposed) |
|------|-----------|------------------------------|
| Code layout | About 190 JS files in the repo root, one large `index.html`, no build step | Modules in folders by domain (import, elements, patient, patterns, review, share), shared core, a real front-end build |
| Scope | Features added faster than they were checked | MVP first; every feature needs a user, an acceptance test and an owner |
| Meaning | Class of an element known in one place, ignored in others | One element-meaning layer used by every view (see R1) |
| Numbers | Same words for different counts in different screens | One glossary, one source for each count, tested for agreement (R4) |
| AI | Off by default, schema-checked, helpful ideas, weak failure handling | Keep the stance; add usable errors, cost gating, clear provenance (R9, R10) |
| Process | One row per session, split rule, strong rigour, heavy bookkeeping | Keep one-row-at-a-time and the split rule; lighter files (section 8) |
| Data policy | Synthetic or approved data only | Must be rewritten for real use (section 6) |
