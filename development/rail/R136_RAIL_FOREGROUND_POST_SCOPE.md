# R136 rail foreground: the ordinary POST drops the latest GET identity

The authorized owner-map GET projects visualReturnScope from the authenticated
account/role generation. Ordinary rail board POST returns the exact committed
ride and clock, but not that GET-only field. The client replaces its current
snapshot on the POST; requiring the raw current packet to contain the scope
skips the rail refresh on immediate background return.

Keep the read identity derived only from a successful official GET. A
scope-less POST supplies a potential current ride, not identity; require
generation and native CID (if present) to agree, then the next authentic
GET must still prove the same opaque scope and exact committed ride or
matching existing arrival record. Auth/read failure invalidates issued
tokens; mismatching actor does not release an old displayed ride's hold.
This does not add access to rides, assert client coordinates, rerun boarding,
or change authority, receipt, position, journey state or payment.

`CITY_NATIONAL=1 node --test tools/r136-rail-foreground-post-scope.test.mjs tools/r136-rail-foreground-read.test.mjs`

The new isolated Node test evaluates the actual official GET/POST response
envelopes and client hook/excerpts with mock UI/fetch scheduling; baseline
f170 does zero immediate reads for the scope-less command response, candidate
advances only at the fresh real-phase sample. Tests include each browser
event, stale token after authority failure, other scope/CID/generation.
It is not a live or true browser run.

Exact running Worker staging: use R136 as base, not the source mirror as a
bulk replacement. Stage module stanzas for city2d.js, city2d-transit.js and
city2d-society.js plus its new city2d-rail-foreground.js asset; version bump
the shell's map URL and the map's society/transit import URLs together.
The new helper imports the existing world calendar asset; target that
official version. No server or Metro assets should change. Stop unless
matching initial/rollback asset proof and a real authorized in-flight
isolated browser acceptance are available.