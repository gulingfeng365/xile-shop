# R1264 verified fresh guided metro default selection (source-only)

Official QA6 observation: existing signed-map public planner showed 喜乐城通勤2号线 → 喜乐东06站. At actual 喜乐东14站, the original platform selector defaulted to 喜乐西62站, requiring manual selection. The root agent did not board or pay in this check. The original signed line is xlu-yd-xl-xlc-main-0001-l2; s9 East14, s10 East06, s1 West62 (original signed district YD-XL-XLC-YX exact Git blob cbc9c02ff8d2277e121fac2c047f41e82fa23de3). The original platform controller chooses the first physically reachable stop where no previous choice exists. The original route guide already provides a recommended button; it does not adopt the recommended target.

This candidate makes the initial default truthful without changing actual transport rights:

- A fresh, explicit original entrance only can capture a locally in-memory token from the exact original guide destination, planned gate, first enter, first ride line and origin, actual target gate, current scope/life/pin and guide generation. No token after restored visit, arbitrary entry, passage, or inferred destination.
- The existing original enter must return a genuine same-entrance proof; owner, sequence, original proof timestamps, current map and route must remain unchanged until the first ready platform. If waiting exists, current route changes, player explicitly interacts or selects/focuses dropdown, tab hides/exits, ownership/receipt changes, proof or original choose action is missing, the original default remains. Mixed-generation helper absence falls back to original. 
- Exactly one original **choose** action for the proven target, if different and available; no wait, boarding, ticket, payment, route change, position write or automatic transfer. No retry, no new timer, no extra authority, no new persisted token and no manipulated label prior to original owner confirmation. Original metered confirmation, all later controls and manual choice remain.
- Exact independent R1264 actual raw 3 leaves / 16 unique source anchors, full inverse, all six complete original/candidate Node24 syntax checks and actual extracted planned-route/controller fixtures passed (12 wrong routes/entrances/targets and one-shot/owner/sequence/validity/manual/hidden/pending/blocked/invalid/refusal cases). Actual Cloudflare source-only immutable GET confirmed exact candidate hashes.

| Raw leaf | Original SHA256 | Candidate SHA256 | Original bytes | Candidate bytes |
|---|---|---|---:|---:|
| city2d-rebuild-guide.js | 3ece41563490507a3b85fa256fb3a1a3c5a2c4fd0cfef49f1e70198e9d1da94d | f6e1a2dc3f7d33aaba16792e016f1bb64d74adddf83b44fc4765dd2f2e34f627 | 34016 | 35831 |
| city2d-rebuild-game.js | 494420b8c7841d9058e907c3b1bcb84e996d01abffc1ca647237bbc7fe390f7e | 531211fa899090697e0e343d8aa25c2587eefb9311e6fce3ea9cafa81ecea81c | 64437 | 67474 |
| city2d.js | 2238264fb4dcf09b27de2778c92b4022edaa3f172628b0ace668364ac77ba35b | b27ffc1981fbb023c9815e80955a8ec7318d92689a739bf3ea1f9a4f201ea8cb | 971027 | 971087 |

Run on the exact R1264 raw source leaves in specification order:
```sh
node --experimental-vm-modules tools/test-r1264-verified-guided-metro-default.mjs <guide> <game> <city>
```

The immutable candidate is not active. #2862 truthful-fare candidate is a separate change; any combined pack must preserve both shared client cache aliases explicitly and re-pin exact current baseline. No source-only test constitutes official new-version acceptance. #29 #32.
