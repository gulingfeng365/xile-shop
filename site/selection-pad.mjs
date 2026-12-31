// A local two-stage selection control. Does not claim the pointer, navigation,
// storage or a server action. The caller supplies stable IDs and a scene revision.
export function bindSelectionPad(surface, {
  hit, context, onSelect, onConfirm, onClear = () => {}, canRepeat = () => false,
  clock = globalThis, doc = surface.ownerDocument, win = doc?.defaultView,
  dragPx = 9, holdMs = 400, repeatMs = 180,
}) {
  if (![hit, context, onSelect, onConfirm, onClear, canRepeat].every(f => typeof f === 'function'))
    throw new TypeError('selection pad requires synchronous callbacks');
  if (![dragPx, holdMs, repeatMs].every(n => Number.isFinite(n) && n > 0))
    throw new RangeError('gesture thresholds must be finite and positive');
  let selection = null, press = null, timer, disposed = false;
  const contacts = new Set(), cleanups = [];
  const listen = (node, name, fn, capture = false) => {
    if (!node) return;
    node.addEventListener(name, fn, capture);
    cleanups.push(() => node.removeEventListener(name, fn, capture));
  };
  const stop = () => {
    if (timer !== undefined) clock.clearTimeout(timer);
    timer = undefined; press = null;
  };
  const reset = () => {
    stop();
    const previous = selection;
    selection = null;
    if (previous) onClear(previous.id);
  };
  const suspend = () => { contacts.clear(); reset(); };
  const visible = () => !disposed && !doc?.hidden && surface.isConnected !== false;
  const target = e => Number.isFinite(e.clientX) && Number.isFinite(e.clientY) ? hit(e) : null;
  const current = p => visible() && press === p && context() === p.scope;
  const sameTarget = (p, e) => Math.hypot(e.clientX - p.x, e.clientY - p.y) <= dragPx && target(e) === p.id;
  const selected = (id, scope) => selection?.id === id && selection?.scope === scope;
  const complete = (id, scope, point, confirm, repeatable) => {
    if (!confirm) {
      selection = {id, scope};
      try { onSelect(id, point); } catch (err) { reset(); throw err; }
      return;
    }
    if (!selected(id, scope)) return;
    // Consume a one-shot choice before handing control to application code.
    if (!repeatable) selection = null;
    try { onConfirm(id, 'tap'); }
    finally { if (!repeatable && !selection) onClear(id); }
  };
  const schedule = (p, delay) => {
    timer = clock.setTimeout(() => {
      if (press !== p) return;
      timer = undefined;
      // A menu, scrolled shelf or disabled item can move under a still finger.
      if (!current(p) || !sameTarget(p, p.last) || canRepeat(p.id) !== true) { reset(); return; }
      p.repeated = true;
      try { onConfirm(p.id, 'hold'); }
      catch (err) { reset(); throw err; }
      if (current(p)) schedule(p, repeatMs);
    }, delay);
  };
  const down = e => {
    if (contacts.has(e.pointerId)) return;
    contacts.add(e.pointerId);
    if (contacts.size > 1 || !e.isPrimary || e.button !== 0 || !visible()) { reset(); return; }
    stop();
    const id = target(e), scope = context();
    if (id == null || scope == null) { reset(); return; }
    const confirm = selected(id, scope);
    const repeatable = confirm && canRepeat(id) === true;
    press = { id, scope, confirm, repeatable, repeated: false, pointer: e.pointerId,
      x: e.clientX, y: e.clientY, last: e };
    if (repeatable) schedule(press, holdMs);
  };
  const move = e => {
    if (press?.pointer !== e.pointerId) return;
    if (!current(press) || !sameTarget(press, e)) reset();
    else press.last = e;
  };
  const up = e => {
    contacts.delete(e.pointerId);
    const p = press;
    if (!p || p.pointer !== e.pointerId) return;
    const accept = current(p) && sameTarget(p, e) && (!p.repeatable || canRepeat(p.id) === true);
    stop();
    if (!accept) { reset(); return; }
    if (!p.repeated) complete(p.id, p.scope, {x:e.clientX, y:e.clientY}, p.confirm, p.repeatable);
  };
  const abortPointer = e => {
    contacts.delete(e.pointerId);
    if (press?.pointer === e.pointerId) reset();
  };
  listen(doc, 'pointerdown', e => {
    if (!(e.composedPath?.().includes(surface) ?? surface.contains(e.target))) suspend();
  }, true);
  listen(surface, 'pointerdown', down);
  listen(surface, 'pointermove', move);
  listen(surface, 'pointerup', up);
  listen(surface, 'pointercancel', abortPointer);
  listen(surface, 'lostpointercapture', abortPointer);
  listen(surface, 'pointerleave', abortPointer);
  listen(surface, 'contextmenu', suspend);
  listen(surface, 'keydown', e => {
    if (e.key === 'Escape') suspend();
    // Holding Enter on a native button can synthesize many detail=0 clicks.
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
  });
  listen(doc, 'visibilitychange', () => { if (doc.hidden) suspend(); });
  listen(win, 'blur', suspend);
  listen(win, 'pagehide', suspend);
  // For keyboard or assistive activation only. Do not forward compatibility
  // clicks from the same pointer. Reset on scene/tool/overlay replacement.
  return { reset: suspend, activate(id) {
    if (!visible() || contacts.size || id == null) return;
    const scope = context();
    if (scope == null) { reset(); return; }
    const confirm = selected(id, scope);
    complete(id, scope, null, confirm, confirm && canRepeat(id) === true);
  }, dispose() {
    if (disposed) return;
    disposed = true; cleanups.splice(0).forEach(fn => fn()); suspend();
  }};
}
