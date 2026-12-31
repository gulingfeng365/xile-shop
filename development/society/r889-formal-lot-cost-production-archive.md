# R889 #1595 production archive reconnection

R889 production accepted by release owner via actual website recorded in #32 comment 8172312341. World version 6583: one verified lot (2 units, one held, one shipped), one real cross-city freight consumed 喜乐城→云埠市, known booked cash out 60 including wages held in escrow (not paid), original buyer dispatch cost 33 = seller 30 + carrier 3; no double count, no district allocation, unknown net profit/GDP. No further deployment or production data mutation requested or performed here.

Current R890 active 100% c6314821-7b8e-40cd-aeae-e677c913c5fc: connector read actual active and packed content after verifying no rollback mismatch, 62 modules; stats SHA 84efdbf0cb5ddd99cf8e8f5e665147ede89627d449ae135de6252ee9d2f86abf, deferred reader d1e009083670895dd178e628a8570231f04a94c4d8faa4c673eb71a0cf8b948a unchanged. Original #1595 head fb05afa48a4307eb05bb7bc531cee5da5a1f4955 nine new paths archived byte-identically, all previously absent on latest integration, no shared source modifications. Readback 9/9 exact Git blob and UTF-8 content; dependency blobs identical 3/3.

Node v24.24.0 actual fresh isolated native test executed against freshly retrieved archived source and current matching imports: 1/1 passed, actual original lot/freight, cash conservation, tamper/replay/identity/authority/HEAD rejection, no aggregate writes, net profit unknown. Existing Workerd/DOM proof retained; no new full Workerd claim.

```json
{
  "result": [
    {
      "path": "development/society/r887-formal-lot-cost-statistics-compose.mjs",
      "exact": true,
      "sameUTF8": true
    },
    {
      "path": "development/society/r887-formal-lot-cost-statistics-handoff.md",
      "exact": true,
      "sameUTF8": true
    },
    {
      "path": "development/society/r887-formal-lot-cost-statistics-proof.json",
      "exact": true,
      "sameUTF8": true
    },
    {
      "path": "development/society/r887-formal-lot-cost-statistics.workerd.mjs",
      "exact": true,
      "sameUTF8": true
    },
    {
      "path": "development/society/world63-formal-manufacturing-lot-costs.md",
      "exact": true,
      "sameUTF8": true
    },
    {
      "path": "development/society/world63-formal-manufacturing-lot-costs.mjs",
      "exact": true,
      "sameUTF8": true
    },
    {
      "path": "development/society/world63-formal-manufacturing-lot-costs.proof.json",
      "exact": true,
      "sameUTF8": true
    },
    {
      "path": "development/society/world63-formal-manufacturing-lot-costs.test.mjs",
      "exact": true,
      "sameUTF8": true
    },
    {
      "path": "development/society/world63-manufacturing-lot-cost-owner-read.mjs",
      "exact": true,
      "sameUTF8": true
    }
  ],
  "d": [
    {
      "path": "development/society/world63-formal-manufacturing.mjs",
      "exact": true,
      "old": "c0571b00f26a622da8e02dc60200abafa0360e19",
      "new": "c0571b00f26a622da8e02dc60200abafa0360e19"
    },
    {
      "path": "development/society/world63-formal-manufacturing-lots.mjs",
      "exact": true,
      "old": "0b803b16354fed8b3ab96d8d6990b35a04c10b0b",
      "new": "0b803b16354fed8b3ab96d8d6990b35a04c10b0b"
    },
    {
      "path": "development/society/world63-formal-batch-freight.mjs",
      "exact": true,
      "old": "ccdbcd65b8391816d92c9ff44b2c89e9cce5f0a3",
      "new": "ccdbcd65b8391816d92c9ff44b2c89e9cce5f0a3"
    }
  ]
}
```
