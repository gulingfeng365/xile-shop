# R1264 truthful metro fare status (source-only)

Actual current immutable R1264 version 67aedc28-0067-4056-81fc-8b9e26a67077, official main-map asset leaves. Observed QA6 on the official signed metro route had a normal boarding button but no price shown; the root agent exited without boarding or paying. This patch only prevents unknown price presentation from implying a verified free ticket; it does not claim a verified fare or change actual eligibility. The authenticated original ticket owner and its distinct payment/confirmation flow are unchanged. Missing owner/meter, if any, requires separate formal authority; none is enabled here.

- Only authenticated original metro-session `wait` and `board` action labels, when original meter is absent, append `票价未核实`. Genuine original current positive quote and explicit zero quote retain their exact original labels and confirmation flow.
- Clone existing action object, preserve all disabled states, normal exit/transfer/passage and act/approval source byte-for-byte. No new timer, fetch, authorization, money, ticket, state transition, route, ID, scope, map or account change.
- Exact four cached client leaves, 5 unique spans, full original/candidate inverse and complete parse of all eight leaves executed. Exact actual immutable Cloudflare GET source and SHA/length proof through independent source-only hosted composition; no deployment.

| Raw leaf | Original SHA256 | Candidate SHA256 | Original bytes | Candidate bytes |
|---|---|---|---:|---:|
| city2d-rebuild-metro-session.js | 27b9edb95b962b076112c16ee00b4202280bbc320d6a32b1209405663f3948d4 | 311eec8cd23b926dfdd118b4dd20ff7e42f3b2752f5fa2936bea7851b0e7a402 | 14280 | 14546 |
| city2d-rebuild-session.js | a1638e20baf079315847b33c4cbb4cf2a4ad0ff5b7c9a72a69d84f6b2da9fc6f | c9228dc5bbb6a8cada8a6e68185a135eff99318108e930af4df8e092b8583749 | 166172 | 166197 |
| city2d-rebuild-game.js | 494420b8c7841d9058e907c3b1bcb84e996d01abffc1ca647237bbc7fe390f7e | c52df9eaaad7aaa2eccfab285ba9a1e5e4500d14a432ed950573d522efcc74de | 64437 | 64462 |
| city2d.js | 2238264fb4dcf09b27de2778c92b4022edaa3f172628b0ace668364ac77ba35b | 27cc0dcaed4640290df1b31278e13684b2fb3050e7f277248c78a49ee604dbe5 | 971027 | 971077 |

12 actual extracted action presentation fixtures passed: missing meter, original door/busy/alight/expired/ground-conflict guards, verified positive/zero, no quote/no payment/missing offer, exit and transfer unchanged. Original act and approval byte-identical. Whole original and both cache-chain candidate leaves parse via Node24 VM source module, no game execution. To replay, provide raw exact four leaves in stage specification order:

```sh
node --experimental-vm-modules tools/test-r1264-metro-fare-unverified-display.mjs <metro-session> <rebuild-session> <rebuild-game> <city>
```

No new map owner, paid travel, official new-version acceptance, production mutation or publishing claim. #29 #32.
