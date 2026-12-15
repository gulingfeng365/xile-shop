export const CASE=Object.freeze({
 title:'平日夜班 · 仓配理货',capacity:44,openingStock:13,
 departments:Object.freeze({'produce':'果蔬','pantry':'食品','household':'日用品'}),
 items:Object.freeze([
 ['红富士苹果','produce'],['全麦小餐包','pantry'],['抽纸','household'],
 ['小油菜','produce'],['原味吐司','pantry'],['洗洁精','household'],
 ['彩椒','produce'],['面粉','pantry'],['洗衣粉','household'],
 ['砂糖橘','produce'],['细挂面','pantry'],['厨房纸','household']
 ].map(x=>Object.freeze(x)))
});
export function buildFromRecord(r){
 if(!r||!Number.isSafeInteger(r.revision)||r.revision<0||
 !['fitness','agility','craft','learning','social','presence'].every(k=>Number.isInteger(r[k])&&r[k]>=2&&r[k]<=10)||
 r.fitness+r.agility+r.craft+r.learning+r.social+r.presence!==36)throw Error('INVALID_SAVED_BUILD');
 const aptitude=3*r.fitness+4*r.craft+3*r.agility;
 return {statsRevision:r.revision,aptitude,perRest:Math.max(2,Math.floor(aptitude/10))};
}
export function createPractice(build){
 return {build,position:0,correct:0,rests:0,energy:build.perRest,feedback:null};
}
export function play(state,cmd){
 if(state.position>=CASE.items.length)return {error:'FINISHED'};
 if(cmd.action==='rest'){
   if(state.energy!==0)return {error:'STILL_ENERGY'};
   return {state:{...state,rests:state.rests+1,energy:state.build.perRest,feedback:'rested'}};
 }
 if(cmd.action!=='sort'||!Object.hasOwn(CASE.departments,cmd.department))return {error:'BAD_ACTION'};
 if(!state.energy)return {error:'REST_FIRST'};
 const correct=CASE.items[state.position][1]===cmd.department;
 return {state:{...state,position:state.position+1,correct:state.correct+Number(correct),energy:state.energy-1,feedback:correct?'correct':'incorrect'}};
}
export function view(state,revision){
 if(!state)return {revision:0,started:false};
 const finished=state.position===CASE.items.length;
 return {revision,started:true,...state,finished,total:CASE.items.length,shelfStock:CASE.openingStock+state.correct,
 capacity:CASE.capacity,item:finished?null:CASE.items[state.position][0],departments:CASE.departments};
}
