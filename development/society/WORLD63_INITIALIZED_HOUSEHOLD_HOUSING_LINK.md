# Initialized household → actual existing housing linkage (candidate)

This is an **internal, read-only** adapter. It bridges #966 formal initialized actor state and #848 verified existing housing/tenure to concrete housing review candidates, and preserves/verifies current lawful records using existing authorities. No new schema, route, market owner, permissions, payments, assignments, family relation, assets, or NPC save mutation. Does not install a new housing system instead of the existing one.

## What it actually returns

- Initialized synthetic model household: same deterministic model household reference and positions, all member ordinals must currently be initialized at the same epoch/district/version. Single-person and multi-person proposals distinguished; no invented canonical family, kinship, home or legal tenant. A partially initialized group is reported and does not receive a match.
- Canonical current household: require actual generated CID/generation, immutable signed C38 initial-household receipt, each current member alive, same current household, exact source identity alias, no extra members/unknown legacy actors. This uses existing current D1 rows, not only the baseline household reference.
- Existing public occupancy: all current members' actual home, exact signed family assignment (identity set and count), independent physical registration/geometry, current bed capacity and #848 lawful occupancy classification must coincide. Preserves public occupancy, not a title or rent assertion.
- Existing native renter/owner: only an independently verified current canonical CID/generation/household-to-native-entity binding can reach a real native lease/title record. Exact live home and original market unit, term or title serial/current revision must agree; all other conflicting native rights, birth, formal registration/assignment and nonmatching current residents block. A multi-person household's holder right is **not** proof of all members' co-tenancy.
- New match: actual unallocated/non-conflicting physical catalogue unit with independently verified bed capacity and same district. Explicit verified tenure intent separates rental, purchase and public review. Model intent must be labelled `designOnly` and cannot count as a legal tenancy decision. Match the smallest sufficient actual capacity, deterministic reference/order, no duplicate unit within a request. Native market quotes are exposed only from the existing verified quote callback at the exact same world version/tick/home and in 联邦币. Without this callback, the offer remains an unquoted review candidate. Public matches explicitly require existing signed public occupancy owner. `actualVacancy=null`, no unit reservation/cross-call exclusive promise. Existing protected rights are never reassigned.

## Internal integration

```js
const readHousing = createInitializedHouseholdHousingLink({
  readInitializedState: (env,q) => initializer.readState(env,q,formalPopulationStateAuthority),
  readVerifiedHousingCatalogue: trustedCurrentMapHousingShard,
  readTenureIntent: trustedExistingHouseholdChoiceOrExplicitModelDesign,
  readCanonicalNativeHousingBinding: trustedExistingCidToActorRightsResolver, // optional, absent => unknown
  readOriginalMarketQuote: trustedExistingHomeMarketQuote // optional, absent => unquoted
});
const result=await readHousing(env,{...canonicalPins,ordinals:[ordinal]},initializedHouseholdHousingAuthority);
```

Trusted catalogue callback supplies `verified:true, authorizesWrite:false, epochId, epochAt, worldVersion, processedWorldMs, originDistrict, baselineCity, homes`, with #848 exact address shape and current layout/geometry attestation; required existing home IDs are provided for inclusion by trusted map reader. **Never accept client-provided geometry or entity mapping.** Both world head and all tenure rows read in one D1 batch; final identical world/tick fence. Max 16 requested ordinal representatives /80 resolved state lookups per bounded invocation, ≤1000 real geometry addresses. All outputs are for **internal server consumers**, not public identity/private housing disclosure. Caller must authenticate and minimize output before exposing any page. Adapter does not automatically invoke writes or persist a proposal. Original owner transaction and CAS remain final authority for any actual occupation, tenancy, title or payment.

Intents callback verifies reference, memberCount, worldVersion and tenure `rent|buy|public`; model groups require `designOnly:true`. Native holder callback must bind same epoch/CID/generation/world/household/home and verified entity kind/id, not arbitrary client mapping. Actual original quote callback verifies home/world/tick/tenure/currency/amount, term required for rent. If any missing proof, unknown is returned rather than generating a lease or price.

## Proof

Actual isolated native Workerd D1 source test passed 1/1 (60.395s); exact packed module native test independently passed 1/1 (42.973s), same classifications/negative cases, 9 unchanged tables. Fixture identity/geometry/tenure intent/quote callbacks are explicitly synthetic, native SQL reads actual SQLite engine. Two model candidates, one canonical unhoused market candidate, one existing public household, one native renter holder and one native owner holder; incomplete model family, extra canonical household member, absent native identity binding, stale geometry and wrong authority fail closed. Replay deterministic; all nine fixture tables byte-identical; zero new lease/title/residence/payment. These are **not** real website or actual NPC move-ins.

Packaged independent module: `pop-initialized-household-housing-link-runtime.mjs`, 24663 bytes, SHA256 `70e8ea58443f34bc517d5892f737fb3b97134b785d69fb174d02cee28635723e`. Runtime contains only link + unchanged #848 tenure reader. New route/owner integration remains explicitly assigned to root/authorized shared owner. No production changes.
