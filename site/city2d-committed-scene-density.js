// Adaptive visual-only NPC LOD. The server remains the identity/route owner.
// Never increase a server plan list, duplicate people or affect physical actors.
export const COMMITTED_DENSITY_MODE='verified-activity-balanced-v1';
export const DENSE_PLAN_LIMIT=48;
export function createCommittedSceneDensityBudget(){
 let last=null,ema=16.7,workEMA=0,work=0,samples=0,limit=12,active=false;
 return Object.freeze({reset(){last=null;ema=16.7;workEMA=0;work=0;samples=0;limit=12;active=false;},beginFrame(){if(active)workEMA=.90*workEMA+.10*work;work=0;},observeRenderCost(ms){if(active&&Number.isFinite(ms)&&ms>=0&&ms<=1000)work+=ms;},select(plans,{x,y,viewportWidth,viewportHeight,stamp,dense}={}){
  if(!dense){last=null;ema=16.7;workEMA=0;work=0;samples=0;limit=12;active=false;return plans.slice(0,12)}active=true;
  if(!Number.isFinite(stamp)||!Number.isFinite(x)||!Number.isFinite(y))return [];
  const mobile=Number.isFinite(viewportWidth)&&Number.isFinite(viewportHeight)&&Math.min(viewportWidth,viewportHeight)<560,ceil=mobile?24:48;
  let advanced=false;if(last!==null){const delta=stamp-last;if(delta>=4&&delta<=200){ema=.94*ema+.06*delta;samples++;advanced=true}}
  last=stamp;const target=samples<8?Math.min(24,ceil):ema>43||workEMA>9?12:ema>28||workEMA>5?Math.min(24,ceil):ema>21||workEMA>3?Math.min(36,ceil):ceil;
  // Recover slowly, shed overload quickly. Stable nearest order within each
  // class; canonical and ordinary figures are not in this budget.
  if(target<limit)limit=target;else if(target>limit&&advanced&&samples%8===0)limit=Math.min(target,limit+4);
  const seen=new Set();return [...plans].filter(q=>q&&typeof q.registeredCid==='string'&&q.formalPresence===false&&q.solid===false&&q.interactable===false&&Number.isFinite(q.x)&&Number.isFinite(q.y))
    .sort((a,b)=>Number(!!b.committedRoutine)-Number(!!a.committedRoutine)||Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y)||a.registeredCid.localeCompare(b.registeredCid))
    .filter(q=>{if(seen.has(q.registeredCid))return false;seen.add(q.registeredCid);return true}).slice(0,Math.min(ceil,limit));
 },status:()=>({budget:limit,frameTimeMs:ema,sceneWorkMs:workEMA,samples})});
}
