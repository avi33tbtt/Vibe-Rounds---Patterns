# Plan: methods without time (section 29)

Rows: P29, P30, P31. Rules: section 27.

## Co-occurrence (P29)
FP-Growth association rules with support, confidence and lift, a least patient count, and redundant rules
dropped. Offered as a ranking in Explore; the base rate stays visible.

## Patient groups (P29)
- Hierarchical clustering on code sets first: simple to explain.
- Topic model (LDA) after it. Show each group's top codes and size; no clinical name is invented.
- Stability: rerun with other seeds and halves. Unstable groups are marked, not named as profiles.

## Similar patients (P30)
TF-IDF with cosine, beside the existing Jaccard, showing which shared codes drove the match. Code
embeddings (word2vec) wait for much more data.

## Prediction of a recorded code (P31)
"Is this code likely to be recorded later", research only, on synthetic data. Logistic regression first;
gradient boosting only if it beats it on held-out data. Report calibration, AUC with interval and the base
rate. No per-patient risk score on any screen. Needs a decision, since ND-25 rules out unvalidated prediction.

## Odd records (P31)
Rare-combination scores first, then isolation forest. A flag says "to check", never "error" (as ND-63).
