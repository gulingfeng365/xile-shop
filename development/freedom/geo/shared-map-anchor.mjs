// Explicit equivalences between the two existing renderers, not a world
// georeferencing transform. Tests compare every point to its actual map source.
export const legacyMap = 'ginkgo-legacy';
export const nationalMap = 'national-63';
const modes = Object.freeze([legacyMap,nationalMap]);
const staticAnchors = [
 ['home',[160,200],[7843240,8347160]],
 ['shop',[640,200],[7843720,8347160]],
 ['district-0-10',[52250,3776],[7895340,8350736]]
].map(([id,legacy,national])=>Object.freeze({
 id, [legacyMap]:Object.freeze(legacy), [nationalMap]:Object.freeze(national)
}));
export const sharedMapAnchorIds = Object.freeze(staticAnchors.map(entry=>entry.id));

// Mode should be chosen by the route/authority, not inferred from coordinates
// or trusted merely because a client supplied it. A match is not presence or
// authorization: this helper never moves a player or stores a location.
export function mapSharedAnchor(from,to,location){
 if(from===to||!modes.includes(from)||!modes.includes(to)||
    location?.room!=='street'||!Number.isSafeInteger(location.x)||!Number.isSafeInteger(location.y))
  return null;
 const anchor=staticAnchors.find(entry=>entry[from][0]===location.x&&entry[from][1]===location.y);
 if(!anchor||location.anchorId!=null&&location.anchorId!==anchor.id)return null;
 const [x,y]=anchor[to];
 return Object.freeze({anchorId:anchor.id,room:'street',x,y})
}
