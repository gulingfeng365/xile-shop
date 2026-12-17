// Presentation-only owner testing equipment; never establishes server position.
export const superWalkMultiplier=101;
export function superWalkPaces(manual,navigation,{authorized,equipped,focused,land,freeFoot,sprint}={}){
 const active=authorized===true&&equipped===true&&focused===true&&land===true&&freeFoot===true&&sprint===false;
 return active?{active,manual:manual*superWalkMultiplier,navigation:navigation*superWalkMultiplier}:
  {active,manual,navigation};
}

// Subdivide boosted displacement before the same solid/body checks as ordinary
// walking. Reject nonfinite input and cap the per-update simulation budget.
// A real 40ms step of 101× walking is well inside the budget.
export function sweepOwnerSteps(dx,dy,step){
 if(!Number.isFinite(dx)||!Number.isFinite(dy))return 0;
 const distance=Math.hypot(dx,dy),n=Math.ceil(distance/2);
 if(n>512)return 0;
 for(let k=0;k<n;k++)if(!step(dx/n,dy/n))return k;
 return n;
}
