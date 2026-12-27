export function patchOccupationPilotSceneUI(source){
 const from="import('./city2d-occupation-pilot.js?v=world63-pop-pilot-v1')";
 const to="import('./city2d-occupation-pilot.js?v=world63-pop-pilot-v2')";
 if(source.split(from).length!==2||source.includes(to))throw Error('pilot scene UI anchor mismatch');
 return source.replace(from,to);
}
