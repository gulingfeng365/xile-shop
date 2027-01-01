using Workerd = import "/workerd/workerd.capnp";
const cfg :Workerd.Config = (
 services=[(name="lane",worker=(compatibilityDate="2024-12-01",modules=[
 (name="worker.mjs",esModule=embed "worker.mjs"),
 (name="roster.mjs",esModule=embed "roster.mjs"),
 (name="economic.bin",data=embed "economic.bin"),
 (name="phase.bin",data=embed "phase.bin"),
 (name="fixture.json",json=embed "fixture.json"),
 (name="development/society/current-food-pool/economic-lane-candidate.mjs",esModule=embed "../../current-food-pool/development/society/current-food-pool/economic-lane-candidate.mjs"),
 (name="development/society/current-national-model-baseline/current-phase-owner.mjs",esModule=embed "../../current-food-pool/development/society/current-national-model-baseline/current-phase-owner.mjs"),
 (name="development/society/current-national-model-baseline/current-phase-frame-gzip.mjs",esModule=embed "../../current-food-pool/development/society/current-national-model-baseline/current-phase-frame-gzip.mjs"),
 (name="development/society/current-national-model-baseline/current-phase-plan-cache.mjs",esModule=embed "../../current-food-pool/development/society/current-national-model-baseline/current-phase-plan-cache.mjs")
 ]))],
 sockets=[(name="http",address="127.0.0.1:19277",http=(),service="lane")]
);
