# R134 Metro2 late arrival acknowledgement display

Condition reproduced offline through actual transit `next()` and
draw-entry excerpts: a legitimate same train had been resumed, the
arrival response was unavailable, and a later map snapshot already
contained the accepted arrival receipt. Original progress title still
said “等待到站确认” through the retry interval. This is an asynchronous
presentation bug; it is not evidence of a server double charge or a
real player stranding.

The existing failure string remains until a current actor of the same
native CID and generation reports no pending metro journey and a
matching Metro2 history entry (exact service ID/destination, valid
arrival timestamp). Only then a compact inline status and the progress
title say “已收到到站回执，正在同步下车。” A different person, generation,
direction or service, an extant current journey, and missing evidence
continue waiting. If there is no native CID, no early acknowledgement
text is shown. This does not infer arrival from time alone.

`node --test tools/r134-metro2-late-arrival-feedback.test.mjs`:
baseline fails on the same ride's late read-back; candidate 1/1 passes
with exact R134 route names, actual next/draw entry and synthetic
authoritative snapshots. The prior retry still happens on the same
interval, and only the original successful arrival command exits the
cabin or puts the character at the station. The synthetic test executes
both retries and the existing end-of-ride callback; not a real/browser
ride or real account. No clock, receipt, fare, ticket, role or backend
changes, no deployment.
