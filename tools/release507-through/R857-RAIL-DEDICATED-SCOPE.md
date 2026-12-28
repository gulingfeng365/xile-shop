# R857 scoped G901/G902 official acceptance preconditions (no activation)

## Exact candidate
- Active R857 version 7403efea-0bf8-43a7-ae85-9c84ae7755e7, deployment 5ff3f6d0-d1da-4d9e-8bad-c4f946b56816, main 72f9770d2bb09602be2e42066f5184b5224bb93112cfab90c756072a2dc5ba75. Read-only Web candidate main **814cdfb5bb391566de58cdc74b7153f3b23ff299985bd30f40633bc4d9db4292**.
- Maintains 42/43 exact modules incl statistics 3f46d6fb… and formal-household-economy eb39d37c…, existing historical activity route/scope (all 77 binding fingerprints unchanged; main inverse exact), 264/267 exact original gzip assets, all 66 signed raw/gzip, owner 326a50b3…, and current crowd/cache. Four new rail modules and three existing dynamic assets only. Six browser scripts and nonasset Worker JS syntax parsed; candidate not officially deployed.
- Raw preimages of transit/city/shell/rail-resume/hubs/rail-time unchanged since R852. Reuse #1436 corrected source HTTP 11/11, not official QA. Corrected source rejects stale same-generation projection CID; requires new express board CID and scope matching canonical server-bound role; existing ride and onward history retain proof after revocation. Ordinary G/K unchanged.

## Dedicated account: read-only eligibility
The coordinator must choose exactly one already-approved dedicated low-privilege QA account (not ordinary player, shared account or current operator). Verify against trusted test-account documentation or actual signed-in QA session. Never scan users or search other people's accounts. UID is input from that verified account only. No UID/CID is in this handoff; never deploy placeholders.

Read only the selected UID's existing live CID/generation via original formal database, with same source and epoch as production. The following parameterized SQL is SELECT-only; use authorized XILE_DB binding's actual DB ID without displaying it. Parameter ?1 is already-verified dedicated UID.

    WITH h AS (
      SELECT version,body FROM society_world WHERE singleton=1 AND version>0
    ), p AS (
      SELECT CASE WHEN json_extract(h.body,'$.format')=2 THEN
        (SELECT e.body FROM society_entities e
         WHERE e.kind='people' AND e.entity_id=?1 AND e.revision<=h.version)
      ELSE (SELECT value FROM json_each(h.body,'$.people') WHERE key=?1) END AS body,
      h.version FROM h
    ), ep AS (
      SELECT request_id,command,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND
      ((request_id='national-initial-world.formal.v1' AND version=1) OR
      (request_id='national-initial-world.formal.v2' AND version=2))
      ORDER BY version DESC LIMIT 1
    )
    SELECT p.version,
      json_extract(p.body,'$.cid') AS cid,
      json_extract(p.body,'$.generation') AS generation,
      json_extract(p.body,'$.deceased') AS deceased,
      json_extract(p.body,'$.lifeStatus') AS lifeStatus,
      json_extract(p.body,'$.incident.stage') AS incidentStage,
      json_type(p.body,'$.incident') AS incidentType,
      json_type(p.body,'$.armory.case') AS activeCase,
      json_type(p.body,'$.railJourney') AS railJourney,
      json_type(p.body,'$.metro2Journey') AS metroJourney,
      json_type(p.body,'$.tram') AS tram,
      json_type(p.body,'$.flight') AS flight,
      json_type(p.body,'$.ride') AS ride,
      json_extract(p.body,'$.cabJourney.state') AS cabState,
      json_extract(p.body,'$.caravan.vehicleParking.status') AS parkingState,
      json_type(p.body,'$.work') AS work,
      json_type(p.body,'$.assignment') AS assignment,
      ep.request_id AS epochRequest,ep.command AS epochCommand,ep.world_ms AS epochMs
    FROM p CROSS JOIN ep
    WHERE json_type(p.body)='object';

Within the coordinator's authorized tool scope check UID and CID nonempty, trimmed, no whitespace, length ≤128, generation integer ≥1; current life not deceased, no dead or active incident/case, no ongoing rail/metro/tram/flight/ride/cab-riding/driving or on-duty action (JSON boolean false/null or absent are distinct from an active object; if ambiguous leave blocked). Do not reset state. Require epochCommand='initial-national-world', epochMs safe nonnegative. Compare exact current signed-in QA profile and authoritative same-life GET CID/generation and scope against row. The coordinator computes opaque scope only for comparison:

    const scopeInput=JSON.stringify(['xile-world63-visual-return:v1',row.epochRequest,row.epochMs,approvedQaUid,row.generation]);
    // SHA-256 hex; compare exact to current authenticated GET visualReturnScope.

Report only eligibility booleans, same-scope status and safe version; never output UID/CID, credentials, session, raw presence or private scope. Account with no current legal role, active journey or mismatch not suitable. No role read or modified by this task.

## Activation: single role, two new bindings only
R857 active settings have neither rail binding. Stage exact default-off candidate with inherited original 77 bindings if needed. That is not a playable release. If user specifically approves activating the one verified dedicated role, stage exact new version with prior 77 preserved and only:
- plain_text XL32_RAIL = timetable-v1
- plain_text XL32_RAIL_PILOT_SCOPE = JSON.stringify({uid:approvedQaUid,cid:currentVerifiedCid,generation:currentVerifiedGeneration})

Exactly 79 total, scope JSON exactly three fields. Never use global/test wildcard, alternate IDs, client-provided admission, new roles, replacement credentials or any other binding/schema/permission changes. Verify latest active parent matches pinned deployment, source has both corrected guards, exact candidate main/module hashes and signed resources. Use sole uniform release queue; preserve rollback point. Inspect staged binding values privately, report only 2/2 scoped expected + 77 original unchanged. Activation itself writes no player data, but normal dedicated test interaction creates legal test receipts; cite explicit authorization.

## Official QA: elapsed motion and calendar separate
- Current GET selected QA must show both express flags, actual identity and same scope. A second already-approved QA account must not receive flags; no account changes or broad queries. Default off or revoked must hide express flags. Existing G/K accessible.
- Actual G901 喜乐西站→松泽湖站→云埠东站→澄岭北站→明渠北站→麦塘北站→海棠北站→锦湾北站→鹭港北站→潮田北站. G902 reversed. Physical high-speed gate x=420, y=220, radius=29 in station room: e.g. 喜乐西 metro-241469164:1, 云埠东 metro-222682652:1, 潮田北 metro-68709810:1. Public map coordinates, not player's location. Navigate normally to actual gate and board within actual schedule window; no relocation as substitute for travel.
- Canonical dual-phase motionMs controls boarding, departure, dwell, travel and continuation. Calendar display only. Do not reset, accelerate or otherwise rewrite world clock, do not use synthetic clock in production. Existing full route 11,410 motion seconds including 8x80s dwell; ~3h10m10s motion one way. Practical partial acceptance G901 喜乐西→云埠东 two legs (503s+80s+885s=1,468s motion, ~24m28s), G902 reverse same motion. Record actual elapsed motion and real wall time separately; do not count partial trip as ten-station acceptance.
- Test route picker, actual gate and schedule, new board with CID/scope matching server. Keep same ticket on refresh, role continuity on 2nd leg, original confirmed arrival receipt before creating next leg, no repeated charge (zero-fare scoped service), request stop/cancel at current allowed leg, actual final destination receipt then refresh. Check unchanged bank balance/zero-delta test receipts via scoped verification. Complete routes were isolated source 11/11, not official ten-station runs.
- Revoke the two additions after acceptance no longer needs new boards, under latest exact parent/queue. Never restore stale whole prior version after other groups deploy. Existing authorized bound ride must finish; no new admission. Preserve original 77 and any later approved bindings. Stop on changed role/epoch/authority, unexpected receipt or unknown result; no privilege expansion.

No production writes, deployment, credential access, or official actual browser acceptance performed here.
