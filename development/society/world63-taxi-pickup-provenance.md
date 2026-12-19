# R137 public-road pickup registration check (offline, not connected)

Active Worker version `27efe3b1-0af4-4424-87c1-084dc7b28824`;
SHA-256 `cd920eb69edb902c920b25f3ee15447d1931e741bf2118d7058b69c969c4fad3`.
Read-only inspected 130 matching map/world module assets; taxi/ride-hail explicit location search
only identified a mode constant and vehicle styling, not any municipal pickup records.
No account, real driver, or runtime operator access was used.

- Positive evidence for location type only: `city2d-hubs.js:18` names 喜乐西站 as 高铁, city index 0.
  `city2d-cities.js:6–7` resolves the city array from `city2d-territories.js`; city index 0
  is 喜乐城, administrative ID `YD-XL-XLC`. The terminal row names no dedicated taxi road segment,
  administrative curb permit, or pickup location. Its atlas tuple is not a curb point.
- `city2d-network.js` and `city2d-streets.js` provide streets and pedestrian geometry,
  not pickup permission. A public facility, navigation destination, painted taxi/ride-hail
  vehicle, bus platform, or public parking is not a taxi curb.

`verifyTaxiRegistrationProvenance` is unwired. For a future candidate, reverifiably join a
municipal permit/source record and a specific same-level public roadside stop on current
topology, bound to the original administrative city. The validator never populates the
active directory or derives authority from the coordinates or user-supplied source label.
The only successful fixture is explicitly synthetic; the official v0 remains not-connected.
