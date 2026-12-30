# Ordinary Pages private account read continuity (source evidence only)

This is a separate source change on the verified checkout evidence commit `0e1597be5caaa8929aa5a963a6baa60a34ebf794`. Its ancestor is the Pages ad-hoc trigger commit `6a330b5bf440bdd70d7443188c9382c767ac4c55`; production root Pages deployment identity and unresolved artifact proof are documented in ORDINARY_PAGES_CHECKOUT_ACCOUNT_SCOPE.md. It is not the game map Worker, partner cart, partner checkout, or a new deployment.

## Actual defect and narrow correction
In the real original routed worker and source tested with synthetic users in an in-memory original SQLite schema, a tab whose local account snapshot was A used the current shared B cookie. The original wallet-history view accepted the B order, balance, ledger and inventory and silently adopted B. Independently, the original wallet/mailbox account-tools renderer painted B's private inbox and B's role while its local identity was still A. Only original synthetic fixture rows were used; there was no production session, player-data read, real payment, or production private message.

The existing authenticated read routes `/api/orders` and private `/api/account-tools` (including recipient lookup) now optionally accept the opening account snapshot in `X-Xile-Expected-Account`. It is only a constraint on the server's existing currentUser cookie lookup, not account selection or proof of authorization. On mismatched identity, 409 before any original order, mailbox, role or recipient queries; no other user details. The private account-tools GET response adds only its authenticated own accountId; orders already returned its own user object. Public broadcast remains unchanged. Legacy requests that omit the header retain the original cookie-authenticated behavior. No changes to existing POST actions, rights, mail ownership, original payment checks, ledger, inventory, production data, schema, or pricing.

The browser binds private reads to the opening self ID and local identity epoch. It verifies the returned self ID before rendering any private wallet, mailbox, recipient or role view, clears old rows and controls on mismatch or explicit account change, drops stale/late responses from earlier epochs, and does not fall back to unbound old responses. A restored account/mailbox tab clears stale panels before the existing authorized session read; no polling. The previous checkout candidate uses the same clear path and remains intact. Eight original HTML script references move from m40-account-scope to m41-private-account-scope; server and static scripts must be deployed together, and already-open legacy tabs are not claimed protected.

## Exact evidence
- Parent Worker blob `a39c7b1040c623284b37d7ca4916cf727059074b`, SHA-256 `a5f1d5c9254ff53c072e1835620003aa9a5b898061bc809049dcaae45e4d3d59`. Candidate blob `9e8de30509698ad769afdaaa22c5bb9bb989ca7f`, SHA-256 `05c34c275008b539e698917e6c3a3cdee57ff097159221ed0b25594f99d137bc`. Two private read guards and two same-account-only DTO identity fields; no change to the original write handler.
- Parent app blob `5b027eea523bfd4b9d23c8b67a9f44bdcdd88b3f`, SHA-256 `16e20248075ae4c99387468c84b42d25706546d417f228602265f621299c22e8`. Candidate blob `84f1d5df8c9042ff6b8a5b49d66e6a2c2d0ca7bd`, SHA-256 `a96b9f7501b000c614790e6788a4bb11f373c7aa5934afcc7d7af418d3f00078`.
- Actual original worker routing and real SQLite original schema in isolated fixtures; private reads under a mismatched account execute exactly one authentication SQL query and no order/mail/role/recipient query. No mutating production actions. Same account, old-compatible GET, public broadcast, late A after B (or same-ID re-login), actual recipient picker, stale wallet and mailbox, and missing self-identity field all tested. Original A/B failure directly reproduced.
- Actual 11 private-read tests + prior 13 actual checkout tests = 24 passed, zero failures/cancelled/skips under Node v24.24.0 (with exact old source references).
```sh
node --check site/_worker.js && node --check site/app.js
node --test development/commerce/ordinary-pages-{private-account-read,checkout-account}.test.mjs
# For exact A/B old-source comparison, provide separately retained originals:
XILE_PRIVATE_OLD_WORKER=<checkout-parent-worker.js> XILE_PRIVATE_OLD_APP=<checkout-parent-app.js> \
XILE_PAGES_CHECKOUT_ORIGINAL_WORKER=<original-trigger-worker.js> XILE_PAGES_CHECKOUT_ORIGINAL_APP=<original-trigger-app.js> \
node --test development/commerce/ordinary-pages-{private-account-read,checkout-account}.test.mjs
```

## Release boundary
Source-only candidate checkpoint. Do not merge into #1651, publish Pages, change routes, partner checkout/cart, permissions or send any production account requests on this evidence. Actual root Pages deployed Functions/static bytes are unproven from ad-hoc metadata; verify exact current artifact/owner, obtain separate release and rollback approval, and use dedicated authorized test identities for official website QA. Prior checkout and this private read protection require matched server and fresh static app. Old clients without the optional binding remain historically compatible, not universally hardened by this change. Write paths are unchanged; this is private-read and stale-view continuity, not a claim to repair every possible old client account switch or all administrative operations.
