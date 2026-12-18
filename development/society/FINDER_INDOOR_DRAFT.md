# WIP: formal indoor Finder draft and submit boundary
Base: W0 5b9e6cc (the same Finder source is in 7a55e22). Companion pure model: 360f974. No client wiring or official website acceptance in this checkpoint.

## Submit sequence
`submitFormalFinder({key, name, resolve, mode, roadTown})` is an adapter, not a new planner. Keep each caller's existing resolver and the existing road/walking/transit branch selection. On an explicit press:
1. Resolve/validate the **present** entry; if missing show the existing unavailable message. Never read old coordinates and never derive an entrance from the label.
2. If `world63OwnerPlay && indoor()`, leave the Finder open, put the instruction in `tripIntro` (inside the dialog), and stop before closing the dialog or doing any route/ride mutation. If the caller has the current catalogue's stable key plus a bounded term, remember those only. With no comparable key, show the instruction without a draft. Do not accept a finder-provided callback into the draft.
3. Otherwise perform the existing branch unchanged. Keep `offerAutomaticTrip` and `tripConfirm`'s live foot/boarding checks and `beginRoad`'s existing street/vehicle checks. Do not hoist `canPlanAtFeet` into the shared gate: legal driving would be blocked. Do not change the cancel order for a truly accepted new outdoor route.

| Path in W0 site/city2d.js | Side effect to move behind guard | Exact identifier |
| --- | --- | --- |
| Search result, select 5490–5496 | Own cross-city dialog close / beginRoad; ordinary select uses shared cancellation | Current `entry.key`, user's current trimmed input |
| Directory, visit 5613–5621 | Bridge reset and height deletion, then own cross-city dialog close / beginRoad | May map city center to current catalogue key only when exact descriptor matches; until then message only |
| Targeted shortcut, planRoute 5835–5840 | Cross-city dialog close / beginRoad; ordinary select uses shared cancellation | `civicDestination().id` can be local `bus` or fallback; don't treat bare ID or display name as a global key. Carry a known Finder key only, otherwise message only |
| Nearby/saved/landmark/site/ferry buttons 5365–5377, 5735–5783, 5793–5816 | Common close/cancel, plus advance close in development and Federal Avenue buttons | Use existing catalogue keys only; first pass can preserve drafts from search only, yet guard all formal destination buttons |
| Common formal selection 5338–5349 | `travel.close`, `cancelAutoTrip`, `transitGuide.cancel` | Keep boat/cab protections; this branch may be called without a reusable key |

Keep these formal-only moves separate from the classic/fixture branches. Finder's own open path in W0 already guards full movement `stop()` with `!world63OwnerPlay`; it clears manual input. Do not add any action to a dialog close listener, door/exit listener, background resume, meter/arrow computation, or walking update loop. `travel` is not an existing `walkingOverlayIds` entry; don't add it here.

## Same identity and explicit reopen
- Create one controller per loaded document. In formal mode use the **existing verified** `society.visualReturnScope()` and current `society.tradeSnapshot()?.me?.generation`; unknown/rejected invalidates. Don't use `society.generation()` as proof: it falls back to 1. No saved browser/DB/user history and no identity derived from a term or URL.
- Let targeted shortcuts and existing cancelled map-pick restore take precedence. Only a normal user-opened Finder on actual street footing may prefill the term from the matching draft. Set it through the existing search reset path, not innerHTML. Optionally label the same current result key after catalogue matching; don't insert fake rows when it is absent. If the target isn't a current valid match, preserve only the query and let the user choose another verified result.
- Re-open does not select a row or preview/activate a route. Clicking a row still goes through current `matched.find` and current point resolution; clear the saved key only after the user explicitly chooses the same key and it still resolves outdoors. A new destination chosen by the player is a separate normal action.
- If identity is lost or changed while a restored search is already shown, invalidate the controller and scrub only that still-unedited restored query/result highlight from the visible dialog. Ordinary text typed since reopening belongs to the active Finder, not to the draft. Guard the same scope again before using a still-visible result produced by restoration; don't rely on just the open-time check. The existing session-rejection/scope lifecycle is the dependency for actively scrubbing an open dialog; don't use a timer or storage fallback to make it appear present.

## New acceptance only
1. With an existing walking route/trip marker, select a different valid destination while indoors in each applicable mode. Finder stays open with a useful message; route/bridge state and boarding progress are unchanged by the rejection.
2. Exit normally. Nothing starts. Reopen explicitly, see the old query and a genuine current same-key row; only clicking it permits normal walking, public transport (with its confirmation), or road preview.
3. Existing leased/worksite shortcut and cancelled map-pick behavior is unchanged; unregistered or removed rows do not acquire an entrance. An unrelated result with the same spelling is never activated by draft identity.
4. Unknown/stale auth, account or character replacement scrubs a restored query without starting/cancelling any trip, including a change while the Finder remains open. Reload loses this page-only draft.
5. No stale coordinates, no changes to payment, work, traffic cases, search geometry, or driver/boarding authorities. Before deployment, add the helper to the production owner-rollout asset allowlist and verify the packed import route; this checkpoint adds no asset registration yet. Only official site interaction can count as acceptance.
