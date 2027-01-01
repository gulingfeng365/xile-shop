# R1259 signed building vertical design, source-only (#29/#2450)
Actual R1259 packed entry 905e9707bf39d639d4f0dfc8172c72f5e46532b28a32a485d2432d4a0219be66; candidate 50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724; exact existing map signed pin xl-map-02-05f56dbbb7a3b6f9ac5af2f9 / SHA 306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27; backend and map runtime unchanged. Original active packed scene sources verified (not Git old modules). Static fallback `city2d-towers.js` deliberately unchanged, no replacement assets or additional map files.
- #2450 audited all 296 actual signed districts: 14,596 manufacturing workshops + 63 freight terminals, 22 industrial-support, 31 freight-dispatch; 4,811,184 residential buildings unchanged. Real measured horizontal geometry never changes. Approved **design candidate** heights, not surveyed/statutory physical heights, area, official capacity, parking, access, property, rights or job claims. 
- Actual current `city2d-rebuild-services.js` SHA647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9 profiles: manufacturing first row production/warehouse and repeated production upper row; freight first handling/warehouse and repeated handling upper row; after programLevels only records/office/staff/sanitary. Native programme exactly determines 4.8m production upper versus 3.45m nonproductive upper. Formula is O(1), no per-building room-plan reconstruction, new request, asset or loop. Ground 6.5/8m for these heavy types; #2450 other targeted ground sizes retained. 35-storey office121.1m < old skyline reserve 36×3.45=124.2m, no wider map loading/culling region. Housing, lodging, unsupported and legacy tall-building path use unchanged original ruler.
- Orbit actual measured facadeHeight, per-storey wall bands/windows and cache key programme; the existing facadeAllocation raster cap and focus see total height. Perspective buildingSolid, window bands and conservative visible floor bound use the same physical ruler; original footprint and existing civil visual occluders only, no physics/rights change. Interior3D frame.level uses same signed ruler. Original 24u/m and actual groundPitch/.heightFactor (projection SHA2c9c4f9a6c985400d64133561e22c46d0dfd08d9705b0d3f475da7c08d80b6f4) convert only for orbit; first person in original world units and interior in metres.
- 3 visual modules (orbit/perspective/interior3d); 7 other exact modules ONLY cache import suffixes (includes normal/retry city→game and real dynamic floor→interior, same canonical orbit URL across 3 views). Existing old towers/static geometry unmodified. Current entry packed inverse exact, all nonlisted bytes unchanged. No new public route/data/asset/collisions/receipt/permissions. 
- Node24.24.0 actual complete packed entry plus ten decompressed candidate leaves `--check` 11/11 exit0, pure arithmetic isolated code slice only 8 cases +4 fallback cases passed; never launched a game. 27 unique source patch anchors and exact inverse (see composer for counts). No website QA, no actual publication, no data or migration, no actual output height claim. 
- Need independent source review and exact current release serial slot; if another candidate updates shared packed leaves, rebase exact anchors before deployment. Later official-site validation must compare chosen actual manufacturing/freight ground and upper rooms, housing unchanged, 2D/first-person/fullscreen 3D height, distant visible roof/clipping; no alternative runtime. The statutory/physical-height, use/structure/fire/capacity and parcel loading data remain unresolved. 

```json
{
  "source": "R1259 exact active official packed owner",
  "entryOld": "905e9707bf39d639d4f0dfc8172c72f5e46532b28a32a485d2432d4a0219be66",
  "entryNew": "50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724",
  "originalRule": "PR #2450 scalePolicy / actual serviceFloor program semantics",
  "mapManifest": "306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27",
  "signedRevision": "xl-map-02-05f56dbbb7a3b6f9ac5af2f9",
  "leaf": {
    "city2d-orbit.js": {
      "old": "0183ac0301bc637cc4b05e7700965aefa45e8ea7eeec0f1cfe18968c61b3550c",
      "new": "570d33d3d4314a3bf3f8f38ba23807f508d6f13f11629d129d31a28734adb14e",
      "oldGzip": "4df118eed28ba3708453d1eea681f1016fef2237934fdc28388d33b904c342a4",
      "newGzip": "7ac2cd25796b4eeeeef1bcebb0706d7b20677a73ffd6605ec2e826fc83602c2f",
      "edits": 6
    },
    "city2d-perspective.js": {
      "old": "f044238ec3aa9f29cb4a7e891d967b825234ac0e6e2abca97016a2f652407a60",
      "new": "4a6e2159be037feabafa30097f4a49b0adc15b9e924d52b93f9cb832f965e4cf",
      "oldGzip": "ab810829626113c3fde347e8521dfd435f19ee88811f4a15e107ec57bf968590",
      "newGzip": "a4000ed67953ffbdacab28d79ed01a890fd7ee5459f426291799a4149bf46e51",
      "edits": 7
    },
    "city2d-rebuild-interior3d.js": {
      "old": "787adf9b8749a9c97b3710d9e1fbb8ba265fab4f48b61259b89ed12dd82c261d",
      "new": "847f4a2ce264f47e919201e66fcfa5fd53567e6ffd709c95fbb15ab83c9980e4",
      "oldGzip": "9bd95cf5f1d68e691ef1b9f355c82b799f1273068e4817a3f878df6ba6045099",
      "newGzip": "f8bf62eb9cffbbf3d0b37108b19c15518358bda76c56addb90f9bd35940b76b7",
      "edits": 3
    },
    "city2d.js": {
      "old": "3e7b9376acaa48c2660c2ba7e17ee345733f1acc3bf521e344e2e70984c5ec17",
      "new": "acf96f511108d7930749ecdf7174daaee00ee0c14e60213e3665917e0109e156",
      "oldGzip": "7746d91c21f078cb0aa52702f3042a2e4076ae84a9ca8f7bca6235074a5a6e61",
      "newGzip": "45cdd215f60f6628bbf1c645e568252b16613513d1a8473b8a0e64e07584cb82",
      "edits": 4
    },
    "city2d-rebuild-floor.js": {
      "old": "b5481dad4ae902ddedf9d3bc3af4314b65a34a8b9a56eda964034507952272db",
      "new": "b4385bd5ea55bd8ab7160e3ab1c32cb2f0f5e81766cd084af83b572940157fa3",
      "oldGzip": "c8101af14108ef43a4064244d3fcc8b5d4dcfe68352556419c59533cbfd547c9",
      "newGzip": "6a3038d443a23b8660dd067b402f240888331bf64f31a5d89540169be64e737a",
      "edits": 1
    },
    "city2d-rebuild-session.js": {
      "old": "20253da6126d6e79020ee6a9d8e1c7a324cce957d5f8bd70334de2c595798904",
      "new": "999851e743676f2434096668991f8e04d6ad48eaacc75ff15594625b64e4dd2a",
      "oldGzip": "b10d54795b2a13a2b8aa36bf63d5a0ca4202500ec984cb81d789449ac40a05eb",
      "newGzip": "48b856a99cde5ae482aeaec22f7e2b8c46afee2a38e1354a9652e326102bfd99",
      "edits": 1
    },
    "city2d-sealed-shop-threshold.js": {
      "old": "c811bb9913fb9572e51a86f6ab4d854f9bb7c0b91e738136b5232e6b6b016c44",
      "new": "ebe42a4435763dbaa61053fecc223ad4bc5d08da8539690586b707b283915289",
      "oldGzip": "fc8aa9d851059ba846bb94cba7bcc261a8347bbc99c8ed2984463dc2ee30757e",
      "newGzip": "2790d942518c597fdf0049fc97a9b72c309cf9b3cf330a9ad6d906ed31188b0a",
      "edits": 1
    },
    "city2d-rebuild-activity.js": {
      "old": "f1947c6de82bbc24454f7eab8fca8bcacc6dc6ae968deb7659c5a7f4f398b53c",
      "new": "210b7c243c6b55e80a1140c52a868a7abd9bd1cba8788c2ed04dc3eb5cce1dc5",
      "oldGzip": "600a0a3268e4d1ad8478a1de27bde6431b907a9d08160ab90ad1da227e02d95d",
      "newGzip": "037888db5317f28d154501378f3509d89a6fa33084f02c2a1cf5b9133ab159a6",
      "edits": 1
    },
    "city2d-rebuild-game.js": {
      "old": "104209c632a01d4da05202e71f97b6feaac58a947173085e21e4d3637e8d4215",
      "new": "8d21bc55d8717b7514c4202f2e4bfbaf771ae2ee0ac0a5bc25fe0021f6f5b6c7",
      "oldGzip": "f4172e9d40ec80e760eab684c1eed5a699a2c3df84cd43e0153d07c47d18a834",
      "newGzip": "0ccf4bb772f014366c76dab4f4fd38eea1976095b2cab1a39ba7a94feba754f3",
      "edits": 2
    },
    "city2d-retail-model-visitors.js": {
      "old": "1ce1aaf6b62745f41779a31353923690345ee277e79a59fa56691a22f1285756",
      "new": "82afd47637a3d9f3c563d6694bd068758c8d3631ea0ebc8a470e2a6c8535b186",
      "oldGzip": "af1d225a8118dde7f9ce4692a23e6e575f80a69fef0896fd62db03b122e826d1",
      "newGzip": "85f0566a50a2a7b66ae8ed4fd9efda97efa43f99954fa3ad410bca21aa2b2469",
      "edits": 1
    }
  },
  "sourceOnly": true,
  "formalWrite": false,
  "activationAuthorized": false,
  "nodeChecks": 11,
  "gameRuntimeExecuted": false
}
```
