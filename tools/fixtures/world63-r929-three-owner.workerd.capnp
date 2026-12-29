using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = (services=[(name="three-owner-isolated",worker=(compatibilityDate="2026-08-06",modules=[
(name="test.mjs",esModule=embed "test.mjs"),
(name="bundle.mjs",esModule=embed "bundle.mjs"),
(name="world63-map296-runtime.mjs",esModule=embed "world63-map296-runtime.mjs"),
(name="world63-society-owner-candidate.mjs",esModule=embed "world63-society-owner-candidate.mjs"),
(name="world63-reviewed-park-handoff.mjs",esModule=embed "world63-reviewed-park-handoff.mjs"),
(name="world63-vehicle-water-map-shared.mjs",esModule=embed "world63-vehicle-water-map-shared.mjs")
]))]);