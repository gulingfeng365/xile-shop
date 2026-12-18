# Ordinary tram cab release when formal authority removes the actor

A valid response without the old tram number already used the normal
cab-leave callback. A 401, or an explicit formal admission of
`new-player` or `world-not-ready`, instead cleared the role data and left
the old cab view/HUD active. This invokes the existing local cab exit
on those explicit negative branches, without reopening the management
dialog, driving further, issuing a pulse, inventing rider positions, or
claiming arrival at a station. Ambiguous network failures still do
not count as an authoritative end. The existing manual leave/normal
valid-response behavior, in-cab controls, tram passenger handling and
job/payroll are unchanged.

`node --test tools/r134-tram-cab-authority-loss.test.mjs`.
Native Node source-seam replay old failed; patched 1/1 covers 401, both
explicit unavailable admissions, non-authoritative 503, manual exit and
original valid read losing the cab. The street fallback is the already
existing callback's same-tile stand in a fixture; this is not browser
acceptance or a real movement. No official endpoint, credentials,
backend write, payment or release.
