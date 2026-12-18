# Formal furniture integration checkpoint (disabled)

This branch has no production route, catalog entries, merchant approvals, live prices,
sale authorization, schema migration, or deployment. The example registry is
deliberately empty. Do not copy the BUILD preview products or example values into it.

A future trusted adapter may supply the following rows from formal authority.
All effective/until fields use authoritative world ticks, not browser time.
- SKU: id, art kind, approvalId, approved, effective, until. BUILD catalog artwork
  identifies the shape only; its price is never read.
- Seller: id, open, approved, effective, until, licenceId. Licence separately binds
  same seller, approved furniture-retail purpose, and effective interval.
- Offer: id, sellerId, licenceId, sku, revision, amount, approved, effective, until.
  The user's input confirms offer identifier, revision and displayed integer amount;
  tenant or buyer identity is taken from authenticated server authority instead.
- Stock: one UUID per existing instance, sku, kind, sellerId, revision, offerRevision,
  state=available, owner=null; do not derive this from map fixtures or basic SKU totals.

The planner returns only CAS preconditions and a transaction intention. Use the
separate atomic checkout proof in 5716dd7 for ledger ordering, failure recovery
and idempotency; a production D1 batch and authoritative loaders are not supplied.
Guard observed stock, offer and world versions and bind the request ID to the
canonical command. Only a committed receipt plus matching actor, stock instance
and custody can project private inventory. Closing a seller after a valid sale
does not remove already-owned furniture.

Placement is a preview, must preserve room-provided furniture, and always checks
the current private lease, exact room/revision, and the layout's real existing
geometry. Production placement still needs a dedicated guarded write that
updates both custody and layout revision. The current public v1 free layout route
must continue to refuse unknown additional instances; keep that route unmodified.

Run: node --test tools/world63-furniture-contract.test.mjs
