// Local selection gestures for benign world interactions, e.g. choosing a shelf
// and marking items on a packing list. This controller owns no game state,
// pointer capture, movement, storage, network, or business authorization.
export function bindSelectionPad(surface, {
  hit, context, onSelect, onConfirm, canRepeat = () => false,
  clock = globalThis, doc = surface.ownerDocument, win = doc?.defaultView,
  dragPx = 9, holdMs = 400, repeatMs = 180,
}) {
  if (![hit, context, onSelect, onConfirm, canRepeat].every(f => typeof f === 'function'))
    throw new TypeError('selection pad requires hit/context/selection/confirmation callbacks');
  if (![dragPx, holdMs, repeatMs].every(n => Number.isFinite(n) && n > 0))
    throw new RangeError('gesture thresholds must be finite and positive');
  let selection = null, press = null, timer, disposed = false;
  const contacts = new Set(), cleanups = [];
  const listen = (node, name, fn) => {
    if (!node) return;
    node.addEventListener(name, fn);
    cleanups.push(() => node.removeEventListener(name, fn));
  };
  const stop = () => {
    if (timer !== undefined) clock.clearTimeout(timer);
    timer = undefined; press = null;
  };
  const reset = () => { stop(); selection = null; };
  const suspend = () => { reset(); contacts.clear(); };
  const target = e => Number.isFinite(e.clientX) && Number.isFinite(e.clientY) ? hit(e) : null;
  const current = p => !disposed && !doc?.hidden && press === p && context() === p.scope;
  const sameTarget = (p, e) => Math.hypot(e.clientX - p.x, e.clientY - p.y) <= dragPx && target(e) === p.id;
  const schedule = (p, delay) => {
    timer = clock.setTimeout(() => {
      timer = undefined;
      if (!current(p) || !canRepeat(p.id)) { reset(); return; }
      p.repeated = true;
      // Queue only after delivery: never replay a burst after a slow frame.
      try { onConfirm(p.id, 'hold'); }
      catch (err) { reset(); throw err; }
      if (current(p)) schedule(p, repeatMs);
    }, delay);
  };
  const down = e => {
    if (contacts.has(e.pointerId)) return;
    contacts.add(e.pointerId);
    if (contacts.size > 1 || !e.isPrimary || e.button !== 0 || doc?.hidden) { reset(); return; }
    stop();
    const id = target(e), scope = context();
    // hit() must return a primitive stable object ID (null for overlays, empty
    // space or disabled targets). context() is a stable scene/tool revision.
    if (id == null || scope == null) { reset(); return; }
    if (selection && selection.scope !== scope) selection = null;
    const confirm = selection?.id === id && selection.scope === scope;
    press = { id, scope, confirm, repeated: false, pointer: e.pointerId, x: e.clientX, y: e.clientY };
    if (confirm && canRepeat(id)) schedule(press, holdMs);
  };
  const move = e => {
    if (press?.pointer === e.pointerId && (!current(press) || !sameTarget(press, e))) reset();
  };
  const up = e => {
    contacts.delete(e.pointerId);
    const p = press;
    if (!p || p.pointer !== e.pointerId) return;
    const accept = current(p) && sameTarget(p, e);
    stop();
    if (!accept) { selection = null; return; }
    if (!p.confirm) {
      selection = { id: p.id, scope: p.scope };
      onSelect(p.id, { x: e.clientX, y: e.clientY });
    } else if (!p.repeated) onConfirm(p.id, 'tap');
  };
  const abortPointer = e => {
    contacts.delete(e.pointerId);
    if (press?.pointer === e.pointerId) reset();
  };
  listen(doc, 'pointerdown', e => {
    // A menu, second finger outside the pad, or another control supersedes a
    // pending selection without cancelling the caller's automatic movement.
    if (!(e.composedPath?.().includes(surface) ?? surface.contains(e.target))) suspend();
  });
  listen(surface, 'pointerdown', down);
  listen(surface, 'pointermove', move);
  listen(surface, 'pointerup', up);
  listen(surface, 'pointercancel', abortPointer);
  listen(surface, 'lostpointercapture', abortPointer);
  // Exit and re-entry is not a tap. Do not capture or claim events from menus.
  listen(surface, 'pointerleave', abortPointer);
  listen(doc, 'visibilitychange', () => { if (doc.hidden) suspend(); });
  listen(win, 'blur', suspend);
  listen(win, 'pagehide', suspend);
  // Call reset on e.g. scene/tool/overlay change; dispose when removing pad.
  // Deliberately no click/touchend fallback: no second compatibility dispatch.
  return { reset: suspend, dispose() {
    if (disposed) return;
    disposed = true; suspend(); cleanups.splice(0).forEach(fn => fn());
  }};
}
