# Hosting, tenancy and sign-in options (row P0.4, proposed ND-9 and ND-10)

Recommendation is Claude's; the owner decides in row P0.9. Where real patient data may live is decided by the real-use policy (row P0.5), with legal input; this file does not settle it. Until then the product runs on synthetic data only.

## Hosting and tenancy (proposed ND-9)

| Area | Options | Trade-off | Recommended |
|------|---------|-----------|-------------|
| Where it runs | A. Customer hosts it (their cloud or servers). B. Vibe Rounds hosts it. C. Both | A: data stays with the customer, more support effort. B: simpler to operate, Vibe Rounds becomes responsible for the data and the region. C: flexible, two ways to test and support | Build for **C**: container images and one setup guide that run anywhere. Vibe Rounds hosts the synthetic-data environment now. Real-data hosting is chosen after P0.5 |
| Tenancy | A. One organisation per deployment. B. Many organisations in one deployment with a tenant id and row-level rules | A: strongest isolation, simplest rules, deletion and region follow the deployment. B: cheaper per customer, but every table, query, job and export needs the tenant id and one mistake leaks data | **A** for the first product. Revisit B only after a real multi-customer need and a security review; adding it later means a schema change |
| Environments | One, or separate dev, test and production | Real data must never reach dev or test | Three: **dev** and **test** on synthetic data only, **production** separate, with its own database and secrets |
| Secrets and config | Files in the repo, or environment and a secrets store | Secrets in git are the common failure | Environment variables from a secrets store; none in git; CI scans for them |
| Backup and recovery | None, ad hoc, or scheduled and tested | Audit history (ND-4) must survive | Scheduled database backups and a restore test before P8 |
| Region | Any, or fixed per deployment | Law and contracts may fix it | Fixed per deployment; the region is set by the policy |

## Sign-in and roles (proposed ND-10)

| Area | Options | Trade-off | Recommended |
|------|---------|-----------|-------------|
| Identity | A. Accounts and passwords stored in the app (as the experiment). B. OpenID Connect with an identity provider (self-hosted or managed). C. SAML for organisation single sign-on | A: no outside service, the app owns password risk. B: standard, supports multi-factor, lets customers use their own provider. C: needed by some large organisations | **B**, with C added only when a customer requires it. The provider is chosen in P1.4, with the owner's approval, as it is a new dependency |
| Multi-factor | Optional, or required for some roles | Reviewers and admins can change knowledge and data | **Required** for admin and reviewer; strongly encouraged for everyone |
| Accounts | Shared, or one per person | A second reviewer (ND-24) and the audit (ND-7) mean nothing with shared accounts | **One account per person**; no shared logins |
| Roles | admin, reviewer, user (old PD-18) plus named permissions | Roles must match what the content owner needs | Keep the three roles; rewrite the permission list in P1.4; roles live in the app, not only in the provider |
| Sessions | Long-lived tokens in the browser, or server-side sessions | Tokens in browser storage are easier to steal | Server-side sessions in an HTTP-only, secure cookie; timeout and sign-out everywhere; sign-ins and failures audited |
| Break-glass | None, or a documented emergency admin | Lockout by a provider failure | One documented emergency admin path, audited, in the setup guide |
| Reviewer identity | Organisation name, or a person | "Vibe Rounds" is the content owner; each approval needs a person | Each review is tied to a signed-in person account and the organisation |
