# R139 immutable shoreline interaction fixture

QA only; do not merge into or package with the production application. Three public static browser assets, extracted from the immutable already-deployed R139 Worker version `f6a3cf84-fa07-47d4-9ea2-262317dae559` (official archive `afc5a7d085476981b0533808cbe2d21cdc81a632`; whole Worker SHA-256 `f35abb64860adbf3fb76734ce65de8728174b59441fdbdf8020db89676c6aec9`). No Worker source, runtime bindings, account data, logs or credentials included. Fixture does not change the release queue or authorize runtime use.

Copy only these three fixture blobs into a separate temporary directory. On GNU/Linux/macOS, from this directory:

```sh
mkdir -p decoded
for f in open-world.html city2d.css city2d.js; do
  openssl base64 -d -A < "$f.gz.b64" > "decoded/$f.gz"
  gzip -dc "decoded/$f.gz" > "decoded/$f"
done
cd decoded
shasum -a 256 -c <<'EOF'
0a9e43f78ffd2517230cd1bb251a142283a64e1f47b1e42f186c593dda75f408  open-world.html
49bcb0a94a2aed7650735b6a1f31ad29882d0f66884d207da42819f14136e8e1  city2d.css
dcffb09ed491641336a04122df3e27025c32ad75715a3460c86c305a950828e8  city2d.js
024e949b4eeacaf5e10e830075b8d475c4305354607b565dd8e6d85eb0d19053  open-world.html.gz
42e2873c7967c01428aad5bc371c3ffe83859861b7fc018838196956ed9ad571  city2d.css.gz
6ec0dccac8a493abbc1c427e25c34333950609885fe0c7b9cce9cf2d8db47f8b  city2d.js.gz
EOF
```

Pass the decoded public assets to [the two-scene test at 6688286](https://github.com/gulingfeng365/xile-shop/blob/6688286b8ca189fd61cbe8d6ac3acb672f244f7b/tools/qa/world63-shore-invite-short-screen.mjs), in the already agreed isolated QA environment only. Interpreting the result: touch targeting only; no claim about real Android, a player actually changing position, training, issuance, acceptance or release.
