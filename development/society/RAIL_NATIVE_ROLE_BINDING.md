# Formal railway fresh native role/world binding (WIP)

## Exact formal write point

Source checkpoint `1b54df3a0ebcc25b6db93db4358449836e037fb1`.
This task does not touch the #32 hall copy work; the write point below is
a coordinated handoff, not an active source change.

`development/society/worker.mjs`, `processWorld`, lines 79–83 enforce
the authenticated `user`/request receipt and branch around action execution
on replay. After use of `existingWorld63` and the original physical
station gate and rail clock validation, and before existing same-batch
receipt plus version-checked `writeState` (lines 173–181), adapt only the
new-board branch:

```js
import {freshOfficialRailJourneyBinding} from './rail-native-role-binding.mjs';
import {world63VisualReturnScope} from './world63-visual-return.mjs';

// Immediately around existing act(...) inside the no-replay branch:
const formalRailBoard=env[existingWorld63]===true&&command.type==='railLife'&&command.op==='board';
const previousRailJourney=formalRailBoard?(s.people[user]?.railJourney??null):undefined;
// Original delta=act(...) remains here verbatim.
if(formalRailBoard){
 const role=s.people[user];
 const worldScope=await world63VisualReturnScope(db,user,role);
 const binding=freshOfficialRailJourneyBinding({
  formal:true,role,previous:previousRailJourney,action:command,worldScope
 });
 if(binding)Object.assign(role.railJourney,binding)
}
```

The existing role is loaded using the authenticated user in the same
trusted state. `world63VisualReturnScope` hashes the validated initialization
receipt, user and role generation; `world63-auth-entry.mjs:94–96` uses
this same formula for official GET. `model.mjs:699–708` includes the
actor’s own journey in the visible player projection. No value for either field is read
from the client request. When identity or epoch evidence is missing, the
ordinary boarding result remains unchanged rather than inventing a binding
or changing eligibility. Do not run the hook for GET, arrival, replay,
sandbox, legacy motion records, or after a CAS conflict without rereading.
Design needs no migration: prior records are never rebound. Do not write
this scope into listings, public passenger stories, or telemetry.

The helper returns only `{cid,worldScope}`, leaving established journey
generation and every other field intact. The companion G101 display
adapter also requires its world scope to match the new journey's stored
scope. Physical gate, amount, receipt, reload voyage auth, coordinates,
tickets, and database shape are untouched; the future actual write would
only add two JSON fields to newly authorized rail journeys.

Independent tests use the formal line catalogue, original validation,
fake official role input and in-memory camera storage. Before integrating,
verify deployed Worker source/owners and run the real official entry
against an isolated synthetic D1 fixture to assert no other entity or
ledger posting changes. Then official acceptance still requires a new,
naturally boarded G101 ride; an existing legacy ride cannot prove this.
