using Workerd = import "/workerd/workerd.capnp";
const cfg :Workerd.Config = (
 services=[(name="reducer",worker=(compatibilityDate="2024-12-01",modules=[
 (name="worker.mjs",esModule=embed "reducer-worker.mjs"),
 (name="roster.mjs",esModule=embed "roster.mjs"),
 (name="accounts.bin",data=embed "accounts.bin"),
 (name="pages.bin",data=embed "pages.bin"),
 (name="reduce-fixture.json",json=embed "reduce-fixture.json"),
 (name="development/society/current-food-pool/economic-lane-pages.mjs",esModule=embed "../../current-food-pool/development/society/current-food-pool/economic-lane-pages.mjs"),
 (name="development/society/current-food-pool/economic-district-reducer.mjs",esModule=embed "../../current-food-pool/development/society/current-food-pool/economic-district-reducer.mjs"),
 (name="development/society/current-food-pool/economic-lane-candidate.mjs",esModule=embed "../../current-food-pool/development/society/current-food-pool/economic-lane-candidate.mjs"),
 (name="development/society/current-national-model-baseline/current-phase-owner.mjs",esModule=embed "../../current-food-pool/development/society/current-national-model-baseline/current-phase-owner.mjs"),
 (name="development/society/current-national-model-baseline/current-phase-frame-gzip.mjs",esModule=embed "../../current-food-pool/development/society/current-national-model-baseline/current-phase-frame-gzip.mjs"),
 (name="development/society/current-national-model-baseline/current-phase-plan-cache.mjs",esModule=embed "../../current-food-pool/development/society/current-national-model-baseline/current-phase-plan-cache.mjs")
 ]))],
 sockets=[(name="http",address="127.0.0.1:19278",http=(),service="reducer")]
);
