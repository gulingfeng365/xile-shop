# R1260 dormant legacy rail table allocation guard (actual packed source only)

The official R1260 main Worker source, 5,823,946 bytes, contains an eagerly initialized 367,671-byte generated legacy local-mode rail/lot relocation tuple array. The full actual source AST (1,141 top-level statements) gives exactly two identifiers for its top-level qr: declaration and consumption by the original `if(!k) for (... of qr)` relocation map. The actual Worker sets C.env.CITY_NATIONAL to "1" and derives k from that environment when no document exists (or the original browser/local mode when it does). No global mode or original environment write was found; only a separate block-scoped loop k exists. The existing national relocation map is empty in both versions.

The minimal exact packed edit inserts only `k?[]:` before the original qr literal. National mode no longer allocates 16,074 old local tuple arrays; the same original legacy branch continues to allocate the entire unchanged table and builds all 32,148 identical map entries in original order and value. The full original generated source, generator, source API, original native consumer and literal bytes remain unchanged. The packed table's canonical SHA matches the real retained generated source. No route, geometry, parking, map revision, authorization, data, clock, asset, cache or endpoint is changed.

This is an allocation count/source observation, not an official Worker cold-start latency measurement. The source remains five bytes larger; parsing of the literal still occurs in the compiler and no claim about total parse/startup time is made. The actual packed source was never executed. The giant packed asset dictionary already retains original lazy decompression; the national field landscape lookup and route distance matrix are deliberately outside this narrow change.

The source-only stage helper requires the exact verified input SHA (defaults to the actual R1260 main SHA) and parses the entire actual source with Node's bundled static Acorn parser. It checks original declaration/guard/import-owner evidence, exact full table hash, only original table refs, no original mode writes, no global redeclaration/destructuring change, and unchanged full original source inverse. An integrated composer may supply its own verified exact input SHA, but any changed relevant source dependency is rejected. Actual original/new full Node syntax, legacy and national map equality, eight negative source variants, and independent source-prefix composition all passed.

```
node tools/stage-r1260-legacy-rail-allocation.mjs <actual-worker-main.js> [exact-input-sha]
node development/map-versioning/rebuild/official/legacy-rail-allocation-r1260.static.mjs <actual-worker-main.js> <original-generated-rail-land.js>
```

The CLI emits proof only; a separately authorized existing release composer may use the returned source from the exported helper. It does not create a game environment, upload, deploy, change formal data or switch the current official version. Exact deployment and actual official acceptance remain separate.
