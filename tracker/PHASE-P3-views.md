# Phase P3: Population and patient views

Goal and exit: `plan/05-roadmap.md`, P3. Every requirement row ends with a passing fixture test. Starts after P2 is DONE.

| ID | Row | Size | Needs | Ref | Status |
|----|-----|------|-------|-----|--------|
| P3.1 | Element dictionary view for a batch, class filter, glossary words | M | P2.4 | R1, R4 | SPLIT |
| P3.1b | Element dictionary screen (needs React and Vite OK) | S | P3.1a | R1, R4 | BLOCKED |
| P3.2 | Patient list and patient summary using the one count source | S | P2.4 | R4 | SPLIT |
| P3.2b | Patient list and summary screens | S | P3.2a | R4 | BLOCKED |
| P3.3 | Patient conditions and treatments tables, grouped by class | S | P2.3 | R1 | SPLIT |
| P3.3b | Patient conditions and treatments screen | S | P3.3a | R1 | BLOCKED |
| P3.4 | Timeline with episodes and ticks (R3) | M | P3.3 | R3 | SPLIT |
| P3.4a | Timeline API: episodes and ticks | S | P3.3a | R3 | TODO |
| P3.4b | Timeline screen | S | P3.4a | R3 | BLOCKED |
| P3.5 | Background versus linked treatments; missing-pair explanation (R2) | M | P3.3 | R2 | SPLIT |
| P3.5a | Linked and background treatments API | S | P3.3a | R2 | TODO |
| P3.5b | Treatment pairs screen | S | P3.5a | R2 | BLOCKED |
| P3.6 | Labs panel: flag source column, display rounding (R6, R7), paging (R13) | S | P2.6 | R6, R7, R13 | SPLIT |
| P3.6a | Labs API: flag source, rounding, paging | S | P2.6 | R6, R7, R13 | TODO |
| P3.6b | Labs panel screen | S | P3.6a | R6, R7, R13 | BLOCKED |
| P3.7 | Decision nodes: one event for zero-length prescriptions, bundle folding (R8) | S | P3.5 | R8 | TODO |
| P3.8 | Stable ordering of paired rows (R11) | S | P3.5 | R11 | TODO |
| P3.9 | Population counterparts of P3.3 and P3.5, small cells under 5 hidden | L | P3.5 | ND-2 | TODO |
