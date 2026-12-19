# R139 ordinary-role compatibility boundary (isolated only)

The approved normal page reads the current authenticated session through
`world63-auth-entry.mjs` `readWorldView` (same user controls the projection).
`worldLifePolicy` is optional in that response depending on view scope; missing
does not mean enabled. Existing `world-events.mjs` `readRecentLineage` can only
return from-generation, generation, method, and world timestamp for previously
confirmed events scoped to the actor. The `worker.mjs` mutation/sandbox path
builds `lineageHistory` only under its sandbox/isolated event gate; do not
assume that an ordinary R139 request has it. No ordinary read API supplies the
private candidate ingredients introduced in 709a5b.

Compatibility envelopes keep the authenticated owner binding internal. A
caller cannot pass an owner ID, CID, world, alias or target owner to the local
endpoint. In authorized ordinary view output, stored history may be empty.
The new optional information is just `continuationPreview` with readOnly,
canExecute=false and status, with the current mortality-off decision taking
precedence. It excludes both CIDs, terminal/consent/reservation receipts,
world IDs, and any execution keys. In particular the isolated candidate from
709a alone cannot enable any behavior.

The producer/death/bootstrap/API and asset routes remain untouched. If a
future official read integration is separately approved, use the already
authenticated view projector, do not introduce target-account query fields,
and keep the server's blocked-life policy independent. Do not connect this
loopback route or use its DTO as an executable command.
