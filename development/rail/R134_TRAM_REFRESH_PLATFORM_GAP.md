# Xinglin T1 passenger reload: verified gap, no fabricated ride

Native Node with the R134 repository map modules and extracted production
platform/reentry code confirmed the following ordinary tram case:

- 杏林 T1 杏林广场: platform `tram-241552485`, (7897402,8349061).
- Same route next stop 杏林书院: `tram-241552488`, (7899922,8349061).
- The tab has a legitimate standing position on the first platform. A
  local regular cabin, with local cabin feet, is not eligible for street
  persistence. A refreshed tab with the same public visual scope recovers
  only the last street checkpoint, the first platform; it does not recover
  the cabin nor move to the next platform. An unrelated scope cannot use
  that checkpoint. The office-side `me.tram` is a tram operating/action
  subsystem, not a board receipt for an ordinary passenger.
- Ordinary boarding has a real station gate, but stores private `trip`
  and a departure estimate in the current document; the render phase
  from `railClock` has no per-vehicle ID. Neither the map phase, cabin
  x/y, an old street checkpoint, nor role UID alone may certify a ride.

`node --test tools/r134-tram-refresh-platform-negative.test.mjs`.
Test only, no product change. The actual local board/snapshot is represented
by a cabin fixture, no live vehicle, account, credentials, or browser
traffic used. Future positive recovery needs an authoritative same-CID /
generation board receipt linked to a real physical service/vehicle
instance, verified source station, intended destination, and current
motion. Use the existing server role, not a client-issued ticket; do
not repurpose `me.tram`. No deployments.
