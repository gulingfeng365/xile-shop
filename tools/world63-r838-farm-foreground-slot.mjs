import {createHash} from 'node:crypto';
export const farmWakeProof={
  "before": "327b7efcaea9aa3908762cf1ff907a797f10d2454317fbd8c2a84366f27e0101",
  "after": "2758829768b2ede9f7829fc0bd15afb4eee34e70adac7e3ee12f83fbec1f2056",
  "inverse": true,
  "bytes": [
    196251,
    197049
  ]
};
export const farmWakePairs=[
  [
    "   try{\n    // Hold the current card",
    "   let interrupted=false,resumed=false;\n   const visibility=()=>{\n    if(document.hidden){interrupted=true;resumed=false}\n    else if(interrupted)resumed=true;\n   };\n   document.addEventListener('visibilitychange',visibility);\n   const stillOpen=()=>box.isConnected&&dialog.open&&!document.hidden;\n   try{\n    // Hold the current card"
  ],
  [
    "const visible=()=>box.isConnected&&dialog.open&&!document.hidden;",
    "const visible=()=>stillOpen()&&!interrupted;"
  ],
  [
    "if(!box.isConnected||!dialog.open||document.hidden)return;\n    if(!refreshed",
    "if(!visible())return;\n    if(!refreshed"
  ],
  [
    "   finally{delete box.dataset.farmPending}",
    "   finally{\n    document.removeEventListener('visibilitychange',visibility);\n    delete box.dataset.farmPending;\n    // The ordinary foreground read is suppressed while this card is held.\n    // If the player left and returned before preflight/POST settled, recover\n    // from a fresh server read, never resume an abandoned produce command.\n    if(resumed&&stillOpen()){\n     const until=performance.now()+5000;\n     while(reading()&&stillOpen()&&performance.now()<until)await new Promise(resolve=>setTimeout(resolve,80));\n     if(stillOpen()&&!reading()&&current(data,scope))void sync();\n    }\n   }"
  ]
];
const digest=s=>createHash('sha256').update(s).digest('hex');
export function patchFarmForegroundSlot(source,{reverse=false,exact=true}={}){
 const expected=reverse?farmWakeProof.after:farmWakeProof.before;
 if(exact&&digest(source)!==expected)throw Error('farm-foreground-R838-pin');
 const start=source.indexOf('const _farm63panel='),end=source.indexOf('return farmPanel})(_farmTowns,_farmAddress);',start);
 if(start<0||end<0)throw Error('farm-panel-slot');
 let slot=source.slice(start,end);
 for(const [a,b] of (reverse?[...farmWakePairs].reverse().map(([x,y])=>[y,x]):farmWakePairs)){
  if(slot.split(a).length!==2)throw Error('farm-foreground-anchor');
  slot=slot.replace(a,b);
 }
 const result=source.slice(0,start)+slot+source.slice(end);
 if(exact&&digest(result)!==(reverse?farmWakeProof.before:farmWakeProof.after))throw Error('farm-foreground-candidate-pin');
 return result;
}
