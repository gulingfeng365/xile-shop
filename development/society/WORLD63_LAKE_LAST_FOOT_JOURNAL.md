# Lake last-foot journal: SQLite isolation and restart boundary

Checkpoint follows `7dc5ee3`, without changing the motion producer, 8c17 consumer or
the training/health/respawn code. The test uses the actual map and short dry/shore
movement source but not an entire lake ride. It calls no website or real clock.

The strictly private SQLite test fixture presents a pinned, authoritative head row.
One conditional insert/update stores the last verified foot only if that exact head
still exists, the previous commit ID agrees, frame is adjacent, motion timestamps
abut, and the previously committed endpoint equals the new starting foot. A validated
older response cannot overwrite a newer head. Restart means discarding and recreating
the in-memory reader instance **while retaining the same :memory: SQLite fixture**;
it is not a real process crash or storage durability claim.

The read returns `isolated-last-foot-history` for the same session/role/CID/generation,
initialization world, topology and clock revision. It returns only its historical point,
not geometry proof, a placement command, source trajectory, unknown elapsed interval,
seat state or authorization; `maySettle:false`. The summary may remain historical
after a gap but does not resume motion or fill missing frames. This also cannot permit
unsafe relocation after a new obstruction. No site, schema deployment or player
position persistence is wired. Production would need its own genuine authoritative
foot/head table maintained inside the same formal commit boundary plus restart
and race acceptance against the actual target store; Node SQLite is not that.

Run: `CITY_NATIONAL=1 node --experimental-default-type=module development/society/world63-lake-point-journal.test.mjs`.
