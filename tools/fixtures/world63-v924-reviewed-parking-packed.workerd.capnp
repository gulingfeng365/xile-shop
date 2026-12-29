using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = (
  services = [(name = "isolated-park-map", worker = (
    compatibilityDate = "2026-12-25",
    modules = [
      (name = "test.mjs", esModule = embed "test.mjs"),
      (name = "bundle.mjs", esModule = embed "bundle.mjs"),
      (name = "world63-map296-runtime.mjs", esModule = embed "world63-map296-runtime.mjs"),
      (name = "world63-reviewed-park-handoff.mjs", esModule = embed "world63-reviewed-park-handoff.mjs")
    ]
  ))]
);