// Additive source hook. Extract only its body into the owning life dialog.
// No host file is changed by importing this module.
function installSafety() {
  const safetyRequested = world63OwnerPlay && document.body?.dataset.world63PopSafetyPilot === '1' &&
    popPilotQuery.size === 1 && popPilotQuery.get('pop-safety-pilot') === '1';
  let safetyTarget = null, safetyPanel = null, safetyLoader = null;
  const safetyAllowed = () => safetyRequested && !sessionRejected && dialog.open;
  function appendOccupationSafetyPilot(host) {
    if (!safetyAllowed()) {
      if (sessionRejected && safetyTarget) {
        safetyPanel?.remove();
        safetyTarget.remove();
        safetyPanel = safetyTarget = safetyLoader = null;
      }
      return;
    }
    const target = safetyTarget ??= document.createElement('div');
    if (target.parentNode !== host) host.append(target);
    if (safetyPanel || safetyLoader) return;
    target.textContent = '正在加载公共安全试点…';
    const loader = safetyLoader = import('./city2d-occupation-safety-pilot.js?v=world63-safety-v1');
    const current = () => target === safetyTarget && safetyAllowed() && target.isConnected;
    loader.then(m => {
      if (!current()) return;
      target.replaceChildren();
      safetyPanel = m.mountSafetyPilot(target, {admitted: true});
      if (!safetyPanel) throw Error('panel-unavailable');
    }).catch(() => {
      if (!current()) return;
      target.textContent = '公共安全试点加载失败。';
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.textContent = '重新加载公共安全试点';
      retry.onclick = () => { if (current()) appendOccupationSafetyPilot(target.parentNode); };
      target.append(retry);
    }).finally(() => { if (safetyLoader === loader) safetyLoader = null; });
  }
}
const source = installSafety.toString();
export const safetyHostHook = source.slice(source.indexOf('{') + 1, source.lastIndexOf('}'));

export function integrateSafetyHook(s) {
  if (s.includes('appendOccupationSafetyPilot')) throw Error('safety already wired');
  const once = (needle, value) => {
    if (s.split(needle).length !== 2) throw Error('safety host anchor changed');
    s = s.replace(needle, () => value);
  };
  const close = " dialog.addEventListener('close',()=>{occupationOpenKey=null});";
  const append = '    appendOccupationMarketPilot(box);';
  once(close, safetyHostHook + close);
  once(append, append + '\n    appendOccupationSafetyPilot(box);');
  return s;
}
