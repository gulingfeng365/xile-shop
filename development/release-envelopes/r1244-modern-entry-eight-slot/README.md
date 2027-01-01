# R1244 eight-slot exact modern entry owner

One current modern entry owner only; no worker or HTML candidate is returned.
Dependencies are passed by the integrator, with exact original, intermediate
and final pins from their source PRs:
- `composeBus`: #2341 `composeR1244ModernBusModules`
- `composeMetro`: #2362 `composeR1244MetroExitMapRetryAsset` with
  `{withLink:true}`, includes #2355
- `composeStreet`, `composeStreetImport`: #2360
  `composeStreetPopulation` and `composeStreetPopulationImport`
- `composeRetail`: #2358 `composeR1244CombinedRetailPack`
  
The caller passes the exact original modern owner and original worker as
read-only proof material for the original bus composer. Its temporary HTML
result is not returned. Only modern entry owner output and exact inverse are
returned. Final compression uses level 6; eight unique public gzip slots,
canonical base64, UTF-8, exact original/final source and compressed-byte
hashes. Both metro game URLs and the society import advance; the
rebuild-game population import advances. The deployment integration owner
must separately advance the external HTML host URL once, and the other
70 multipart parts remain unchanged by this tool. The signed bundle is
checked against its exact original canonical digest and raw substring.

Exact live read-only R1244 source composition:
- original owner d9a3cd783709b0377ac32d9d82c85f355b3efd6c67639fcbbd297a9cfa1139dd
- candidate owner 32a295d32c5470961192c9074f02d32995149c2cd6a94dc9131c3c024ffc0c21 (2860293 JS string characters)
- signed bundle 51d012f37a66f9962652b0d46ff57803c99ca1f03818a162815a553ad42056d0
- 8 unique original packed slots and full reverse restoration.

| asset | original source SHA | target source SHA | target gzip SHA |
| --- | --- | --- | --- |
| city2d-traffic.js | 998f52f0d9fb7e3dedc2d539b0b4cc14ed194f0dc6b102ef0786e7fe96794c02 | c0995d486573e64e4f169438812aff89321e63db914a16f86e05f33162bb2380 | df9823eba76ac72308ee860193811f4306c90e04bebe760057bdec7fff0e154b |
| city2d-npc-street-mobility.js | dc12f170b18c146522760c20c0784b26582aae82eb8c7a0b8a88a9665ede33d2 | 526b282d25f86e0f1e071adb3f036e89b2f75bf24146b60d1ccdc15fca9469df | 277dc7993b1652aa3617f1b28cd3e9d245ca09e6f82a144450057c6ccfccfbc9 |
| city2d-ambient-motion.js | 3ced8fdaa3c51772d5412a122b4983b99358cdaf4197c2c6ebbf8ccb4fd75560 | dca5c275fe6c2ad8eaec273c58c094d85ffb962eb6bbb604c6e2f76961214455 | ef8c4da475c9400a98cd87ff6c34b29463500ce1849a5c83638cef9d4bf4ff04 |
| city2d.js | a7a371ce762ce2be44243d7f904cf58786dcda70ed63fe89fae4fd2108477c4a | ea4f54dd6b11afc9d87e6b861889d80e07e24849e17c1135bed5536cf17ebbd4 | ba60abdf13a3c07969cc971893b1c41d7e619ef6ebb546c94decf3fd4b05be53 |
| city2d-rebuild-session.js | bd3e269049b283e5870a2c5be116ecf204f206037d3eb7571c81280eb81b3570 | f60586aac77d11054d4b0c5f4ba3155f037297dcc412953df913427db1691eda | 4242bee01a436de71237a7a3ad134f6f66d31c6086912152eb29a42aea402e12 |
| city2d-rebuild-game.js | 07c0121fde8f7c678bcf2b5a7e4e04c82b50dc9ab8e0dc9d40363a3e634c1a55 | 71680ac45f82eec86174c0560f9d1aa70abb15bdd75410f7843094c43df0c0aa | b580ab7ff4ac20f746b4e58775a1301a4df8b85fdb8ff29b85d75c4ac315088c |
| city2d-rebuild-population.js | 855976367fb2370fb9d204f5f3e10cde91a8d639afd977a34dde42ad05a5949c | 6a11b972e8f1abfe8e6f8b469e867be3b3d0c0a856f347dc1b3608c195963628 | 0bbaa81b18d2cab0f4612ecf22d5c4c3d46913c69d0e2704dcadaa3256c1c2e5 |
| city2d-society.js | f44d1c2716b5ee9391db163139a8d9abb6a4cad92d6fb09b1df01e2c80f8120c | 88000c2b301efe19edfecde37bc7bce66b4fd3f91976e5183019eb2b3fdb2581 | 43cc8ed5ece8bf428a920a7f3a059d75138e00403de0c3bb63dd1e7752c351f8 |

The actual official CF read-only source was transformed using each pinned
callback's same literal operations and intermediate source SHA, then
compressed using Web CompressionStream. The complete owner inverse matched
the actual original byte-for-byte and signed bundle unchanged. The new Node
callback wrapper ESM parse passed; the wrapper's full exact callback
invocation on complete official modules remains to be checked by the
integrator (no unverified claim of Node full-run). Previous dedicated source
candidates verified Node syntax and inverse individually. Official site
gameplay QA and publication remain separately required.

No source payload from the private worker is copied into GitHub, no production
write, data/binding change, game execution or alternative game runtime.
