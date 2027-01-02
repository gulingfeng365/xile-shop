import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const originalGame='83cbdab21d525d946aaac36b752a3dd55779897c3cde37277b28381f4a901f3b';
const spans=[
 {before:`    const run=id=>{
      if(!view)return act(id);
      if(!metroControlCurrent(view,id)||metroRendered?.owner!==owner||metroRendered.key!==key){
        if(id==='alight')staleAlightNotice();return
      }
      if(id==='board'&&metroRendered.boardOffer!==(owner.fare()?.offer??null))return;
      return act(id)
    };`,
 after:`    const run=id=>{
      if(!owner)return act(id);
      // Identical displayed controls may outlive a same-owner update.
      // Re-read the latest rendered view; never reuse an old action key.
      const live=metroRendered;
      if(live?.owner!==owner||!metroControlCurrent(live,id)){
        if(id==='alight')staleAlightNotice();return
      }
      if(id==='board'&&live.boardOffer!==(owner.fare()?.offer??null))return;
      return act(id)
    };`},
 {before:`    const signature=JSON.stringify([key,p?.stage,p?.stationId,p?.toId,recommended,actions.map(a=>[a.id,a.label,!!a.disabled])]);`,
 after:`    // Keep the visible row stable while its displayed semantic choices
    // and owner are unchanged. The separately updated metroRendered key,
    // offer and original pointerdown/click guard still revoke stale presses.
    const signature=JSON.stringify([p?.stage,p?.lineId,p?.stationId,p?.toId,recommended,!!owner?.pending(),actions.map(a=>[a.id,a.label,!!a.disabled])]);`},
 {before:`        if(metroControlCurrent(view)&&current?.stage==='platform'&&!session.metro().pending()){`,
 after:`        const live=metroRendered;
        if(live?.owner===owner&&metroControlCurrent(live)&&current?.stage==='platform'&&!session.metro().pending()){`}
];
export function stageR1263MetroControlStability(raw){
 if(typeof raw!=='string'||sha(raw)!==originalGame)throw Error('exact R1263 game leaf required');
 const begin=raw.indexOf('  function offer(actions,p=null){'),end=raw.indexOf("  const walkingHint=",begin);
 if(begin<0||end<0)throw Error('actual offer owner missing');
 let next=raw;
 for(const {before,after} of spans){if(raw.slice(begin,end).split(before).length!==2||next.split(before).length!==2)throw Error('exact metro controls anchors');next=next.replace(before,()=>after)}
 let inverse=next;for(const {before,after} of [...spans].reverse())inverse=inverse.replace(after,before);if(inverse!==raw)throw Error('source inverse');
 if(!next.includes("view.owner!==press.owner||view.key!==press.key||!metroControlCurrent(view,el.dataset.mapAction)")||!next.includes('metroControlKey(view.owner,view.owner.pose())===view.key')||!next.includes('const priorOwner=metroRendered?.owner??null;')||!next.includes('metroRendered=view;')||!next.includes('if(signature===menu&&priorOwner===owner)return;'))throw Error('original guard/owner/row invariants');
 return {source:next,parent:originalGame,candidate:sha(next),sourceOnly:true,gestureGuardsUnchanged:true,formalWrites:0,mayDeploy:false};
}
