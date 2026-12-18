# G101/G102 purchase preview — isolated integration checkpoint

`GET /api/world/world63/society?feed=rail-purchase-preview` shares the
existing official map endpoint, mode gate and login boundary. Optional
`line`, `from` and `to` constrain the route list; use either true
direction for G101 (喜乐西站 ↔ 云埠东站) or G102 (喜乐西站 ↔ 松泽湖站).
This is a pre-purchase **read-only** status, not a timetable, quote,
ticket, or purchase endpoint.

The catalogue uses canonical rail line and station entries, existing
hall wording and the separately labeled 01 physical check-in. All
directions remain *not on sale* without genuine departure inventory
and price authorities. For a running, paused and unconfirmed clock the
payload distinguishes clock state and separate blocker codes. It returns
an empty departures array, not placeholder times; fare/stock fields are
deliberately absent, never zero or inferred. Reference timetable motion
from the admitted world clock does not prove a run or a seat is selling.

## Exact shared-entry handoff

This checkpoint connects the preview to the official entry in the
local integration harness only. For a later separately approved release,
import the preview factory into `world63-owner-entry.mjs`, reuse actual
`authorizeWorld63` and `readClock`, instantiate one handler, and insert
the following after the original map-mode check/GET journal handling,
immediately before `if(isApi&&request.method==='GET')return read.fetch(request,env)`:

```js
if(isApi&&request.method==='GET'&&url.searchParams.get('feed')==='rail-purchase-preview')
 return preview(request,env);
```

The existing `POST` path and zero-fee on-site boarding, auth, credentials,
receipt, wallet, and player state remain unchanged. Do not turn the
existing physical gate into a ticket purchase or advertise zero fares.
No new main UI link or purchase control is shipped in this checkpoint.

## Verification

`node --test tools/rail-native-role-worker-sqlite.test.mjs` (Node 24),
6/6 actual socket tests and local SQLite cases. The isolated GET tests
map both actual routes and reverse directions, deny unauthenticated access
and unknown/foreign-service routes, reject injected fare parameters,
distinguish paused/unavailable clock, and check unchanged world version,
balances and zero receipts. Unchanged official POST checks also passed.
This does not run Cloudflare workerd, remote D1, real users or live site.
