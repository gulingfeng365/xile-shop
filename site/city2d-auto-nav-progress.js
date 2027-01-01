// Background auto-navigation advances by real elapsed time only.
// Catch-up never exceeds remaining route distance or invents a later clock.
export function autoNavElapsedSeconds(elapsedMs,{maxSeconds=120}={}){
 if(!Number.isFinite(elapsedMs)||elapsedMs<=0)return 0;
 return Math.min(maxSeconds,elapsedMs/1000);
}

export function walkCatchUpDistance(elapsedSeconds,pace,remaining){
 if(![elapsedSeconds,pace,remaining].every(Number.isFinite)||elapsedSeconds<=0||pace<=0||remaining<=0)return 0;
 return Math.min(remaining,pace*elapsedSeconds);
}

export function autoNavBackgroundActive({hidden,autoTrip,walkingGuide,silverRide}={}){
 return hidden===true&&(!!autoTrip||!!walkingGuide||!!silverRide&&!!autoTrip);
}

export function integrateElapsedSteps(elapsedSeconds,step=.04){
 const span=Number.isFinite(elapsedSeconds)?Math.max(0,elapsedSeconds):0;
 const size=Number.isFinite(step)&&step>0?step:.04;
 const steps=[];
 for(let left=span;left>1e-9;left-=size)steps.push(Math.min(size,left));
 return steps;
}

// Only elapsed real time between two ready observations of the same route
// owner and role scope is usable. A blocked or changed interval is discarded,
// never replayed after the identity/scene/overlay becomes valid again.
export function autoNavSampleElapsed(before,after){
 if(!before?.ready||!after?.ready||!before.route||before.route!==after.route||
    !before.scope||before.scope!==after.scope||before.readEpoch!==after.readEpoch)return 0;
 return autoNavElapsedSeconds(after.at-before.at);
}
