// Local, synthetic roles. These are activity and transport mixes, not a
// source of population, authority, employment, route or transaction rights.
export const mixes={
 daily:{walk:250,work:200,shop:150,drive:100,transit:100,home:100,social:70,respond:20,combat:10},
 gathering:{march:500,watch:150,local:100,traffic:80,police:50,care:20,control:100}
};
export const phases=['stationary','walking','driving','crossing','reconnect','npc'];
export const slots=(name,n)=>{
 if(![2,50,200,1000].includes(n))throw Error('population');
 if(['spread','hot'].includes(name))return Array(n).fill('matrix');
 if(!Object.hasOwn(mixes,name)||n!==1000)throw Error('mix');
 const rows=Object.entries(mixes[name]).flatMap(([role,count])=>Array(count).fill(role));
 if(rows.length!==n)throw Error('mix total');
 return rows;
};
export const mode=(scenario,elapsed,duration)=>Object.hasOwn(mixes,scenario)?
 (elapsed<duration*.1?'before':elapsed<duration*.8?'during':elapsed<duration*.9?'dispersion':'after'):
 phases[Math.min(phases.length-1,Math.floor(Math.max(0,elapsed)*phases.length/duration))];

export function roleAt(role,i,phase){
 if(role==='matrix'){
  if(phase==='stationary')return 'idle';
  if(phase==='driving'&&i%10<2)return 'drive';
  return 'walk';
 }
 if(role==='drive'||role==='traffic')return 'drive';
 if(role==='watch'||role==='home'||role==='work'||role==='shop'||role==='social')return 'idle';
 if(role==='transit')return 'transit';
 if(role==='march'&&['before','after'].includes(phase))return 'idle';
 return 'walk';
}
export const code=i=>'p'+i;
export const index=key=>Number(key.slice(1));
export const now=()=>performance.timeOrigin+performance.now();
export function location(name,i,role,phase){
 const group=Math.floor(i/20);
 // An actor and its paired observer share one visibility scope. All
 // district boundaries and interiors in this stress fixture are synthetic.
 const zone=name==='hot'?0:name==='spread'?group:
  name==='gathering'&&i<650&&!['before','after'].includes(phase)?0:2+group;
 const room=role==='home'?'home-'+group+':1':role==='work'?'work-'+group+':1':
  role==='transit'?'train-'+group+':1':'street';
 const local=i%2;
 const x=room==='street'?zone*3*6144+1800+(i%40)*32:175+(i%10)*30;
 const y=room==='street'?2200+Math.floor((i%1000)/40)*36:210+local*24;
 return {x,y,room,zone};
}
export function input(i,t,state){
 if(state==='idle'||state==='transit')return null;
 const direction=(Math.floor(t/1400+Math.floor(i/2)*.071)%2===0)?1:-1;
 if(state==='drive')return {throttle:direction,steer:0,brake:Math.floor(t/100)%67===32};
 return {dx:direction,dy:0,run:false};
}
export function unit(seed){
 let s=seed>>>0;
 return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
}
// Deliberately coarse bins above 1s. Exact count and extrema, bounded
// memory even for tens of millions of frames. Quantiles rounded UP to ms.
export class Times{
 constructor(){this.buckets=new Float64Array(7001);this.n=this.max=this.sum=0}
 add(value){
  if(!Number.isFinite(value)||value<0)throw Error('timing');
  this.n++;this.sum+=value;this.max=Math.max(value,this.max);
  // Keep millisecond resolution through six seconds, then 100 ms bins.
  this.buckets[value<=6000?Math.ceil(value):Math.min(7000,6000+Math.ceil((value-6000)/100))]++;
 }
 toJSON(){
  if(!this.n)return {n:0};
  const pick=k=>{
   let s=0;
   for(let i=0;i<this.buckets.length;i++)if((s+=this.buckets[i])>=this.n*k)
    return i===7000?Math.ceil(this.max):i>6000?6000+(i-6000)*100:i;
  };
  return {n:this.n,avg:+(this.sum/this.n).toFixed(2),p50:pick(.5),p95:pick(.95),p99:pick(.99),max:+this.max.toFixed(2)};
 }
}
export const metrics=names=>Object.fromEntries(names.map(k=>[k,new Times()]));
export const phaseList=key=>mixes[key]?['before','during','dispersion','after']:phases;

export const buyer=(role,i)=>role==='shop'||role==='control'||role==='local'&&i%4<2;

// Keep observers paired during travel. All 650 people share the same
// place throughout the plateau, including the simultaneous stress mode.
export function wave(elapsed,duration,storm=false){
 const people=mixes.gathering.march+mixes.gathering.watch;
 const span=Math.min(15000,duration*.075);
 const due=start=>elapsed<start?0:storm?people:
  Math.min(people,2*Math.ceil((elapsed-start)/span*(people/2)));
 return {inbound:due(duration*.1),outbound:due(duration*.8)};
}
