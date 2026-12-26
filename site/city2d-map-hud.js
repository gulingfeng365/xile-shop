// Viewport HUD: joystick geometry stays locked to the painted ring, and
// non-fullscreen chrome collapses so the map keeps the remaining space.

export const STICK_DEADZONE_AT_DEFAULT = 6;
export const STICK_DEFAULT_RADIUS = 53;
export const STICK_DEADZONE_RATIO = STICK_DEADZONE_AT_DEFAULT / STICK_DEFAULT_RADIUS;
export const STICK_MAX_TRAVEL_RATIO = 0.6;
export const STICK_VISUAL_TRAVEL_RATIO = 0.5;

export function stickGeometry(width, height = width) {
 const size = Math.max(1, Math.min(Number(width) || 0, Number(height) || 0));
 const radius = size / 2;
 const deadzone = Math.max(STICK_DEADZONE_AT_DEFAULT, radius * STICK_DEADZONE_RATIO);
 return {
  size,
  radius,
  deadzone,
  maxTravel: radius * STICK_MAX_TRAVEL_RATIO,
  visualTravel: radius * STICK_VISUAL_TRAVEL_RATIO
 };
}

export function stickFromDelta(dx, dy, geometry) {
 const len = Math.hypot(dx, dy);
 const span = geometry.maxTravel - geometry.deadzone;
 if (!Number.isFinite(len) || len <= geometry.deadzone || span <= 0)
  return {x: 0, y: 0, knobX: 0, knobY: 0, length: len};
 // 从死区边缘连续起步，避免小摇杆一碰边缘就跃升到约 28% 的速度。
 const strength = Math.min(1, (len - geometry.deadzone) / span);
 const x = dx / len * strength, y = dy / len * strength;
 return {x, y, knobX: x * geometry.visualTravel, knobY: y * geometry.visualTravel, length: len};
}

export function fullscreenStickPad({viewportWidth = 0, viewportHeight = 0, compact = false} = {}) {
 const width = Math.max(1, Number(viewportWidth) || 0);
 const height = Math.max(1, Number(viewportHeight) || 0);
 const vmin = Math.min(width, height);
 const preferred = Math.min(168, Math.max(compact ? 96 : 112, vmin * 0.18));
 const widthCap = Math.max(compact ? 92 : 96, (width - 168) / 2);
 const heightCap = Math.max(88, height * 0.28);
 return Math.round(Math.min(preferred, widthCap, heightCap));
}

export function isExpandedViewport({doc, world, frame} = {}) {
 if (!doc) return false;
 const fs = doc.fullscreenElement;
 if (fs && (fs === world || fs === frame || typeof fs.contains === 'function' && world && fs.contains(world))) return true;
 return !!frame?.hasAttribute?.('data-map-presentation');
}

export function readStickGeometry(stick) {
 const rect = stick?.getBoundingClientRect?.() ?? {width: 0, height: 0};
 return stickGeometry(rect.width, rect.height || rect.width);
}

function viewportBox(win, world) {
 const rect = world?.getBoundingClientRect?.();
 const width = rect?.width || win?.innerWidth || 0;
 const height = rect?.height || win?.innerHeight || 0;
 return {width, height};
}

// 拖动时每帧都会调用。相同的值无需反复写入样式、触发属性监听和布局。
function setStyle(el, key, value) {
 const style = el?.style;
 if (!style || style.getPropertyValue?.(key) === value) return;
 if (value) style.setProperty?.(key, value);
 else style.removeProperty?.(key);
}
function setData(el, key, value) {
 if (el.dataset && el.dataset[key] !== String(value)) el.dataset[key] = String(value);
}

export function syncStickViewport({world, stick, frame, doc, win, compact = false} = {}) {
 if (!world || !stick) return null;
 const expanded = isExpandedViewport({doc, world, frame});
 world.toggleAttribute?.('data-stick-expanded', expanded);
 if (expanded) {
  const box = viewportBox(win, world);
  const pad = fullscreenStickPad({viewportWidth: box.width, viewportHeight: box.height, compact});
  setStyle(world, '--pad', pad + 'px');
  setData(world, 'stickPad', pad);
 } else {
  setStyle(world, '--pad', '');
  if (world.dataset?.stickPad !== undefined) delete world.dataset.stickPad;
 }
 const geometry = readStickGeometry(stick);
 setData(stick, 'radius', geometry.radius);
 setData(stick, 'deadzone', geometry.deadzone);
 setData(stick, 'maxTravel', geometry.maxTravel);
 setStyle(stick, '--stick-radius', geometry.radius + 'px');
 setStyle(stick, '--stick-deadzone', geometry.deadzone + 'px');
 setStyle(stick, '--stick-max-travel', geometry.maxTravel + 'px');
 setStyle(stick, '--stick-visual-travel', geometry.visualTravel + 'px');
 return {expanded, geometry, pad: expanded ? Number(world.dataset?.stickPad) : geometry.size};
}

// 按地图实际可视区避开摇杆。数据及伤势文案仍完全由原有状态栏读取。
function placeVitals(box, ring, panel, breath) {
 if (!panel || !box || !ring) return;
 const vitals = panel.getBoundingClientRect();
 const stamina = breath?.getBoundingClientRect();
 const short = box.height < 340 && box.width > box.height && vitals.width > 0;
 const gap = 8;
 const top = 56; // 给顶部的定位或步行条留一整行
 const right = Math.ceil(ring.right - box.left) + gap;
 const crowded = ring.width > 0 && ring.top - box.top < top + vitals.height + gap;
 const left = crowded ? Math.min(right, box.width - vitals.width - gap) : gap;
 const side = Math.max(gap, left) + vitals.width + gap;
 const beside = short && stamina?.width && side + stamina.width + gap <= box.width;
 setStyle(panel, 'top', short ? top + 'px' : '');
 setStyle(panel, 'left', short ? Math.max(gap, left) + 'px' : '');
 setStyle(breath, 'top', short ? (beside ? top : top + vitals.height + gap) + 'px' : '');
 setStyle(breath, 'left', short ? (beside ? side : Math.max(gap, left)) + 'px' : '');
}

export function installStickViewportSync({world, stick, frame, doc, win, compactMedia, cancelStick} = {}) {
 if (!world || !stick || !doc) return {sync() { return null; }, expanded() { return false; }};
 const compact = () => !!compactMedia?.matches;
 const sync = () => syncStickViewport({world, stick, frame, doc, win, compact: compact()});
 const panel = world.querySelector?.('#world63Condition');
 const breath = world.querySelector?.('#breath');
 let previous;
 function onChange() {
  sync();
  const ring = stick.getBoundingClientRect?.();
  // 旋转、展开和退出全屏后，旧触点坐标已不对应当前摇杆。
  if (previous && ring && (ring.left !== previous.left || ring.top !== previous.top ||
     ring.width !== previous.width || ring.height !== previous.height)) cancelStick?.();
  previous = ring;
  placeVitals(world.getBoundingClientRect?.(), ring, panel, breath);
 }
 doc.addEventListener?.('fullscreenchange', onChange);
 win?.addEventListener?.('resize', onChange);
 compactMedia?.addEventListener?.('change', onChange);
 if (frame && typeof MutationObserver === 'function') {
  const watch = new MutationObserver(onChange);
  watch.observe(frame, {attributes: true, attributeFilter: ['data-map-presentation']});
 }
 if (typeof ResizeObserver === 'function') {
  const resize = new ResizeObserver(onChange);
  for (const el of [world, stick, panel, breath]) if (el) resize.observe(el);
 }
 onChange();
 return {sync, expanded: () => isExpandedViewport({doc, world, frame})};
}

function pill(doc, id, label, controls) {
 const button = doc.createElement('button');
 button.id = id;
 button.type = 'button';
 button.textContent = label;
 button.setAttribute('aria-controls', controls);
 button.setAttribute('aria-expanded', 'false');
 return button;
}

export function installCompactMapSpace({main, directions, play, keys, world, doc} = {}) {
 if (!main || !doc) return null;
 main.setAttribute('data-map-space', 'compact');
 const host = play || main;
 let toggles = doc.getElementById?.('mapSpaceToggles');
 if (!toggles) {
  toggles = doc.createElement('div');
  toggles.id = 'mapSpaceToggles';
  toggles.setAttribute('role', 'toolbar');
  toggles.setAttribute('aria-label', '地图面板');
  host.append(toggles);
 }
 const keysToggle = pill(doc, 'mapKeysToggle', '键位', 'keys');
 toggles.append(keysToggle);

 const setKeys = open => {
  main.toggleAttribute('data-keys-open', open);
  keysToggle.setAttribute('aria-expanded', String(open));
 };
 const closeAll = () => setKeys(false);
 keysToggle.addEventListener('click', () => setKeys(!main.hasAttribute('data-keys-open')));
 const onKey = e => {
  if (e.key !== 'Escape' || doc.querySelector?.('dialog:modal')) return;
  if (!main.hasAttribute('data-keys-open')) return;
  e.preventDefault();
  closeAll();
  keysToggle.focus?.({preventScroll: true});
 };
 doc.addEventListener?.('keydown', onKey);
 doc.addEventListener?.('pointerdown', e => {
  if (!main.hasAttribute('data-keys-open')) return;
  if (toggles.contains?.(e.target) || keys?.contains?.(e.target)) return;
  closeAll();
 }, true);
 closeAll();
 if (world) world.dataset.mapSpace = 'compact';
 if (directions) directions.dataset.mapSpace = 'compact';
 return {
  toggles,
  keysToggle,
  closeAll,
  keysOpen: () => main.hasAttribute('data-keys-open')
 };
}
