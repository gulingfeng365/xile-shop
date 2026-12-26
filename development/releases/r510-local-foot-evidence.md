# R510 narrow footway test (isolated actual packed assets)

Active main `08ca5e6e16f9172b03ad1aeab7c005365466971eac49ecd958e5312f9dd64620`, candidate `f136596d42d7061a79a6ddc858348391307d295c4da52033faa1baf0c2b30993`. Read-only exact decompression and import of candidate map/guide with CITY_NATIONAL=1 on Node 24. Fixture coordinates from actual map; dynamic vehicle/pedestrian fixtures synthetic, not official browser. Original failed route's precise stopped coordinates inferred from 11m and physical fixture. No deployment, no official acceptance by this test.

Use input JSON {main: gzip+base64 exact R510 main, delta: string of exact stored JSON}; append END newline. The test uses actual candidate bytes, asserts SHA, imports exact packed assets. 5 clear routes, 10 blocked occupancy tests, three negatives. Existing exact 54m long-distance blockage is not covered by this narrow fix.

```
{"from":[7843240,8347160],"path":[[7843148,8347160],[7843148,8347190],[7843096,8347190],[7843096,8347160],[7842890,8347160]],"ms":47.042482999997446,"road":96,"steps":104,"car":{"path":null,"waiting":true},"person":{"path":null,"waiting":true}}
{"from":[7843154,8347160],"path":[[7843148,8347160],[7843148,8347190],[7843096,8347190],[7843096,8347160],[7842890,8347160]],"ms":8.234545999999682,"road":96,"steps":83,"car":{"path":null,"waiting":true},"person":{"path":null,"waiting":true}}
{"from":[7843150,8347160],"path":[[7843148,8347160],[7843148,8347190],[7843096,8347190],[7843096,8347160],[7842890,8347160]],"ms":11.343990999997914,"road":96,"steps":82,"car":{"path":null,"waiting":true},"person":{"path":null,"waiting":true}}
{"from":[7843154,8347155],"path":[[7843148,8347155],[7843148,8347191],[7843096,8347191],[7843096,8347155],[7842890,8347155],[7842890,8347160]],"ms":10.935803000000305,"road":96,"steps":87,"car":{"path":null,"waiting":true},"person":{"path":null,"waiting":true}}
{"from":[7843154,8347164],"path":[[7843148,8347164],[7843148,8347192],[7843096,8347192],[7843096,8347164],[7842890,8347164],[7842890,8347160]],"ms":76.69590700000117,"road":100,"steps":82,"car":{"path":null,"waiting":true},"person":{"path":null,"waiting":true}}
negatives: clear path, road origin, >420u passed

```
