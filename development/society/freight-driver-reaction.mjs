// Display a neutral reaction for a verified, already-running fictional freight
// shift. Scope is the validated map view key, not a credential. The caller
// must supply the currently applied formal snapshot and its trusted time.
const scope=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const safe=n=>Number.isSafeInteger(n)&&n>=0;
// The existing freight scheduler ends its evaluated crossing at this bound.
// This is a display validity window, not a new route or right to intervene.
const evaluatedWindow=65_000;
const driverFeedback=Object.freeze({
 kind:'freight-driver-feedback',
 status:'on-current-duty',
 text:'司机正在执行货运班次，保持原有通行安排。'
});
function activeView(snapshot,checked){
 return snapshot?.readOnly===true&&snapshot.preview===false&&snapshot.paused===false&&
  checked?.paused===false&&scope(snapshot.visualReturnScope)&&checked.scope===snapshot.visualReturnScope&&
  safe(snapshot.worldVersion)&&snapshot.worldVersion>0&&checked.worldVersion===snapshot.worldVersion&&
  safe(snapshot.now)&&safe(checked.worldMs)&&checked.worldMs>=snapshot.now&&Array.isArray(snapshot.couriers)
}
function matchesRun(run,selection,at){
 if(!run||run.cancelled||run.done||!safe(run.city)||run.city>=63||!safe(run.index)||
   !safe(run.arrive)||!safe(run.go)||run.go<run.arrive||at<run.go||at-run.go>=evaluatedWindow)return false;
 const role=run.index-run.city*60-40;
 if((role!==1&&role!==2)||run.style!==(role===1?'truck':'van'))return false;
 return selection.city===run.city&&selection.arrive===run.arrive&&selection.departure===run.go&&
  selection.driver==='civic-'+run.index&&selection.style===run.style;
}

// A render preview may show a predicted departure with no saved server run.
// It cannot call itself current. Reject old map/city and any ambiguous run.
// The returned UI string reveals no driver key, route, position or asset,
// and carries no authority to change any driver, occupant or vehicle.
export function readFreightDriverReaction(snapshot,checked,selection){
 if(!selection||!activeView(snapshot,checked)||selection.scope!==checked.scope||
    selection.worldVersion!==checked.worldVersion)return null;
 let count=0;
 for(const run of snapshot.couriers){
  if(matchesRun(run,selection,checked.worldMs)&&++count>1)return null;
 }
 return count===1?driverFeedback:null;
}
