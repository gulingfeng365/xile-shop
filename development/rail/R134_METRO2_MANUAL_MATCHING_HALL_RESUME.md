# Metro 2: resume the approach from the manually entered matching hall

A proven automatic Metro 2 approach can reach a surveyed exterior door
while the official scope read is temporarily unavailable. The existing
street guide reaches the door and clears the active walking segment, but
automatic entry waits for scope. The normal manual door interaction can
already put the character into the hall. Previously the attempt stayed in
`metro-approach` indefinitely once the scope returned, because it rejected
all indoor states.

Only admit the actual matching origin hall while resuming the same
scope. Require the real Metro2 entrance ID, exact station name and no other
walking path, and go through the existing swept platform walk. Do not
open the street door a second time or permit boarding through this route;
all original destination/service/door/clock/receipt checks still govern
boarding. A different hall/room, a different identity, ongoing movement,
or a blocked platform path does not give new entry permissions. The
normal outdoor exact-footpoint gate is unchanged.

Native Node source replay old-fail/candidate 1/1: city hall registered
non-zero tile `metro-241573310`, missing/restored scope, same hall goes
to the already existing (420,220) platform target; wrong room/name,
other identity, active path, blocked path and normal outdoor positives
retain their behavior. This test injects the authorized indoor position
rather than taking over a real character. Independent of the previous
pre-boarding label and last-walk candidates; not an official acceptance or
deployment.
