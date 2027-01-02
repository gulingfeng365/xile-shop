// Source-only actual unsigned cabin observation; no formal placement or runtime.
import{createHash}from'node:crypto';import{gunzipSync,gzipSync}from'node:zlib';const sha=x=>createHash('sha256').update(x).digest('hex');
export const plans=Object.freeze({
  "city": {
    "source": "acf96f511108d7930749ecdf7174daaee00ee0c14e60213e3665917e0109e156",
    "candidate": "48506717302b66471b5887bd4832a253e3be75d25b21e59f1ec7556018c35da5",
    "edits": [
      {
        "start": 7644,
        "end": 7680,
        "before": "'./city2d-rebuild-vehicle-resume.js'",
        "after": "'./city2d-rebuild-vehicle-resume.js?v=unsigned-cabin-passive-e46f4d78eca6'",
        "label": "single actual resume leaf cache edge"
      },
      {
        "start": 372623,
        "end": 372718,
        "before": " if(unsignedCabinBoot&&!unsignedCabinBoot.dismissed)return false;\n if(registeredExternalRelease",
        "after": " // A private unsigned observation is not a transport/actor authority gate.\n if(registeredExternalRelease",
        "label": "no manual local-cabin presence lock"
      },
      {
        "start": 374958,
        "end": 375503,
        "before": "  else if(j.dismissed&&j.scope===bound.scope&&j.cid===bound.cid&&j.generation===bound.generation&&j.titleKey===bound.title.key){\n   // This is a new observed native drive after the player explicitly chose to continue,\n   // not the recovered private marker. Do not reclaim a newer tab's checkpoint.\n   const current=unsignedCabin.read(bound);\n   if(j.stamp===bound.stamp&&current?.writer===j.writer&&current?.seq===j.seq)unsignedCabin.acquire(bound,pose,current);\n   else if(j.stamp!==bound.stamp&&!current)unsignedCabin.acquire(bound,pose);\n  }",
        "after": "  else if(j.passive&&j.scope===bound.scope&&j.cid===bound.cid&&j.generation===bound.generation&&j.titleKey===bound.title.key){\n   // A new actual unsigned physical drive, not the recovered private data.\n   // Archive the exact original local view before changing its active key;\n   // never reclaim a newer tab, do not erase earlier fractional position.\n   const changed=j.stamp!==bound.stamp||j.pose.x!==pose.x||j.pose.y!==pose.y||j.pose.angle!==pose.angle;\n   if(changed&&unsignedCabin.acquire(bound,pose,null,{stamp:j.stamp,writer:j.writer,seq:j.seq,wire:j.wire}))unsignedCabinBoot=null;\n  }",
        "label": "new observed unsigned native drive cannot erase old private marker"
      },
      {
        "start": 375564,
        "end": 380298,
        "before": "function localCabinPane(b,held){\n const dialog=document.createElement('dialog');dialog.setAttribute('aria-label','找回上次驾驶位置');\n dialog.style.cssText='width:min(90vw,430px);padding:16px;border:1px solid #748996;border-radius:12px;color:#edf3f1;background:#19282e';\n const h=document.createElement('h2'),point=document.createElement('p'),status=document.createElement('p'),preview=document.createElement('canvas');\n h.textContent='上次驾驶的位置';point.textContent='本机最后看到：'+Number(held.pose.x.toFixed(2))+'，'+Number(held.pose.y.toFixed(2));\n status.textContent='旧行程没有服务器出发回执。你的本机位置已保留，未向其他玩家广播，也不会变成停车或交易凭据。';\n preview.width=540;preview.height=230;preview.style.cssText='display:block;width:100%;height:auto;background:#293a40;touch-action:none';\n const c=preview.getContext('2d');let dx=0,dy=0,scale=1,drag=null;\n function draw(){if(!c)return;const {x:cx,y:cy,angle}=held.pose;c.fillStyle='#24383e';c.fillRect(0,0,540,230);c.strokeStyle='#4d626a';\n  for(let i=-1;i<12;i++){const u=(i*54+dx)%594,v=(i*54+dy)%324;c.beginPath();c.moveTo(u,0);c.lineTo(u,230);c.stroke();c.beginPath();c.moveTo(0,v);c.lineTo(540,v);c.stroke()}\n  c.save();c.translate(270+dx,115+dy);c.scale(scale,scale);c.rotate(angle);c.fillStyle='#9cdbc6';c.fillRect(-16,-7,32,14);c.fillStyle='#263e45';c.fillRect(3,-5,5,10);c.restore();\n  c.font='16px sans-serif';c.fillStyle='#dfeae8';c.fillText('私有位置标记 · 非全市实时位置',12,23);try{if(Math.abs(cx)<1e9&&Math.abs(cy)<1e9){const tile=world?.at?.(cx,cy);if(tile?.area)c.fillText(String(tile.area).slice(0,40),12,213)}}catch{}\n }\n preview.onpointerdown=e=>{drag=[e.clientX,e.clientY];preview.setPointerCapture(e.pointerId)};\n preview.onpointermove=e=>{if(!drag)return;dx=Math.max(-235,Math.min(235,dx+(e.clientX-drag[0])*540/Math.max(1,preview.clientWidth)));dy=Math.max(-85,Math.min(85,dy+(e.clientY-drag[1])*230/Math.max(1,preview.clientHeight)));drag=[e.clientX,e.clientY];draw()};preview.onpointerup=preview.onpointercancel=()=>{drag=null};\n const action=(label,run)=>{const btn=document.createElement('button');btn.type='button';btn.textContent=label;btn.style.margin='4px';btn.onclick=e=>{e.preventDefault();e.stopPropagation();void run()};return btn};\n const center=action('居中',()=>{dx=dy=0;scale=1;draw()}),zoom=action('放大/缩小',()=>{scale=scale===1?1.5:1;draw()});\n const check=action('核对本人车辆',async()=>{check.disabled=true;try{\n  const fresh=await society.refreshResidents(),q=verifiedOrdinaryDrive(fresh,b.scope,i=>society.canDrive(i));\n  if(society.sessionRejected()||fresh?.visualReturnScope!==b.scope||fresh?.me?.cid!==b.cid||fresh?.me?.generation!==b.generation){status.textContent='当前身份尚未核实；本机记录没有变更。';return}\n  if(!q||q.title.key!==b.title.key){status.textContent='还没有这辆车的权威行驶记录，本机位置仍保留。你也可以继续操作已确认的角色。';return}\n  if(!atOrdinaryDrive(q,{x:Math.round(held.pose.x),y:Math.round(held.pose.y),angle:held.pose.angle})){status.textContent='服务端另有同车位置；本机记录未覆盖。如要回到服务器已确认的位置，请点下方按钮。';return}\n  end('已核实原驾车位置，正在按原行程恢复。');\n }catch{status.textContent='暂时无法核对；本机位置未丢失，可稍后重试。'}finally{check.disabled=false}});\n function end(msg){if(unsignedCabinBoot?.dialog!==dialog)return;unsignedCabinBoot.dismissed=true;dialog.close();dialog.remove();tell(msg);queueMainFrame()}\n const continueGame=action('继续操作已确认的角色（保留本机记录）',()=>end('已按你的选择继续原角色；本机上次驾驶位置仍保留。'));\n dialog.oncancel=e=>e.preventDefault();for(const type of ['keydown','keyup','pointerdown','pointerup','click'])dialog.addEventListener(type,e=>e.stopPropagation());\n dialog.append(h,point,preview,center,zoom,status,check,continueGame);document.body.append(dialog);dialog.showModal();draw();return dialog;\n}\nfunction retireLocalCabinView(){unsignedCabinBoot?.dialog?.remove();unsignedCabinBoot=null;unsignedCabinBound=null}\nfunction pendingCabinBoot(scope){\n const job=unsignedCabinBoot,now=society?.tradeSnapshot(),me=now?.me;\n if(job&&(society.sessionRejected()||scope&&job.scope!==scope||me&&(job.cid!==me.cid||job.generation!==me.generation))){retireLocalCabinView();return false}\n if(job?.dismissed)return false;\n if(job){\n  const q=verifiedOrdinaryDrive(now,scope,i=>society.canDrive(i));\n  if(q&&q.title.key===job.titleKey&&atOrdinaryDrive(q,{x:Math.round(job.pose.x),y:Math.round(job.pose.y),angle:job.pose.angle})){\n    job.dismissed=true;job.dialog?.remove();return false\n  }\n  reviewedDriveResumeWaiting=true;return true;\n }\n if(!reviewedMapIdentityReady()||society.sessionRejected()||ordinaryDrivePending(now))return false;\n const b=unsignedBinding(scope),held=b&&unsignedCabin.read(b);if(!b||!held)return false;\n if(!document.hidden){unsignedCabinBoot={scope,cid:b.cid,generation:b.generation,titleKey:b.title.key,stamp:b.stamp,writer:held.writer,seq:held.seq,pose:held.pose};unsignedCabinBoot.dialog=localCabinPane(b,held)}\n reviewedDriveResumeWaiting=true;return true;\n}",
        "after": "// A historical unsigned cabin is local observation, not a world position.\n// Its private record remains available, but it never blocks a verified\n// ordinary actor or requests a manual recheck/disconnect/scene transition.\nfunction retireLocalCabinView(){unsignedCabinBoot=null;unsignedCabinBound=null}\nfunction pendingCabinBoot(scope){\n const job=unsignedCabinBoot,now=society?.tradeSnapshot(),me=now?.me;\n if(job&&(society.sessionRejected()||scope&&job.scope!==scope||me&&(job.cid!==me.cid||job.generation!==me.generation))){retireLocalCabinView();return false}\n if(job||document.hidden||!reviewedMapIdentityReady()||society.sessionRejected()||ordinaryDrivePending(now))return false;\n const b=unsignedBinding(scope),held=b&&unsignedCabin.read(b);if(!b||!held)return false;\n // Only the original exact verified life and title can see this note.\n // No render/position/vehicle state is created from private storage.\n unsignedCabinBoot={scope,cid:b.cid,generation:b.generation,titleKey:b.title.key,stamp:b.stamp,writer:held.writer,seq:held.seq,wire:held.wire,pose:held.pose,dismissed:true,passive:true};\n tell('本机上次未确认的驾车位置已保留，当前正式角色可以继续操作。');\n return false;\n}",
        "label": "replace manual blocking unsigned cabin dialogue with one read-only passive local note"
      },
      {
        "start": 380299,
        "end": 380463,
        "before": "function reviewedNativeDriveBoot(scope){\n if(unsignedCabinBoot&&!unsignedCabinBoot.dismissed&&pendingCabinBoot(scope))return false;\n if(mapEntryPainted)return true;",
        "after": "function reviewedNativeDriveBoot(scope){\n // The retained private unsigned position never blocks current owner boot.\n if(mapEntryPainted)return true;",
        "label": "no manual unsigned cabin boot lock"
      },
      {
        "start": 381731,
        "end": 381857,
        "before": " if(rebuilt.session.scene()==='street'&&!ordinaryDrivePending(society?.tradeSnapshot())&&pendingCabinBoot(scope))return false;",
        "after": " if(rebuilt.session.scene()==='street'&&!ordinaryDrivePending(society?.tradeSnapshot()))pendingCabinBoot(scope);",
        "label": "notify only after original verified idle scene, never gate ordinary boot"
      }
    ]
  },
  "resume": {
    "source": "798699137d565acf6014ce37048ff662b935c2681624917ef574cab4ceedd3f9",
    "candidate": "e46f4d78eca611b7840aa8eb1cc45498f5ba2250bc13dff1fa87aa5511dc5b6d",
    "edits": [
      {
        "start": 7877,
        "end": 7913,
        "before": "let owner=null,last=null,revision=0;",
        "after": "let owner=null,last=null,revision=0,pendingAcquire=null,pendingSave=null;",
        "label": "retain exact local attempted storage until actual durable readback"
      },
      {
        "start": 8049,
        "end": 8239,
        "before": "  const v=JSON.parse(s.getItem(k+':'+w));return v?.v===1&&v.stamp===b.stamp&&v.writer===w&&Number.isSafeInteger(v.seq)&&v.seq>0&&cabinPoint(v.pose)?{pose:{...v.pose},writer:w,seq:v.seq}:null",
        "after": "  const wire=s.getItem(k+':'+w),v=JSON.parse(wire);return v?.v===1&&v.stamp===b.stamp&&v.writer===w&&Number.isSafeInteger(v.seq)&&v.seq>0&&cabinPoint(v.pose)?{pose:{...v.pose},writer:w,seq:v.seq,wire}:null",
        "label": "exact previously read private wire required before archival"
      },
      {
        "start": 8260,
        "end": 9249,
        "before": " function acquire(b,p,expected=null){try{if(!b||!cabinPoint(p))return false;const s=storage(),k=key(b),current=read(b);\n  if(expected&&(current?.writer!==expected.writer||current?.seq!==expected.seq))return false;\n  const old=s.getItem(k);revision=(current?.seq??0)+1;owner={scope:b.scope,stamp:b.stamp};const rec={v:1,stamp:b.stamp,writer,seq:revision,pose:{x:p.x,y:p.y,angle:p.angle}};\n  s.setItem(k+':'+writer,JSON.stringify(rec));s.setItem(k,writer);last=rec.pose;if(old&&old!==writer&&/^[a-zA-Z0-9-]{12,80}$/.test(old))s.removeItem(k+':'+old);return true\n }catch{return false}}\n function save(b,p){try{if(!b||!cabinPoint(p)||owner?.scope!==b.scope||owner.stamp!==b.stamp)return false;const s=storage(),k=key(b);\n  if(s.getItem(k)!==writer)return false;if(last&&last.x===p.x&&last.y===p.y&&last.angle===p.angle)return true;\n  last={x:p.x,y:p.y,angle:p.angle};s.setItem(k+':'+writer,JSON.stringify({v:1,stamp:b.stamp,writer,seq:++revision,pose:last}));return true\n }catch{return false}}",
        "after": " function acquire(b,p,expected=null,priorObserved=null){try{if(!b||!cabinPoint(p))return false;const s=storage(),k=key(b),current=read(b);\n  if(expected&&(current?.writer!==expected.writer||current?.seq!==expected.seq||current.wire!==expected.wire))return false;\n  const old=s.getItem(k);if(old&&!/^[a-zA-Z0-9-]{12,80}$/.test(old))return false;\n  const oldKey=old&&k+':'+old,oldRaw=oldKey?s.getItem(oldKey):null,prior=priorObserved??(expected?{...expected,stamp:b.stamp}:null);\n  // No previously seen exact record means no permission to replace an\n  // unrelated private active record, even when read(b) sees another stamp.\n  if(oldRaw!==null&&!prior)return false;\n  if(prior){\n   // Only exact previously seen private bytes may be archived. They are\n   // never read as a current placement or used to create a server receipt.\n   const v=oldRaw&&JSON.parse(oldRaw);\n   if(old!==prior.writer||oldRaw!==prior.wire||v?.v!==1||v.writer!==old||v.stamp!==prior.stamp||v.seq!==prior.seq||!cabinPoint(v.pose))return false;\n   const archive=k+':archived:'+JSON.stringify([old,v.stamp,v.seq]),archived=s.getItem(archive);\n   if(archived!==null&&archived!==oldRaw)return false;\n   if(archived===null)s.setItem(archive,oldRaw);\n   if(s.getItem(archive)!==oldRaw||s.getItem(k)!==old||s.getItem(oldKey)!==oldRaw)return false;\n  }else if(s.getItem(k)!==old||oldKey&&s.getItem(oldKey)!==oldRaw)return false;\n  const next=(current?.seq??0)+1,rec={v:1,stamp:b.stamp,writer,seq:next,pose:{x:p.x,y:p.y,angle:p.angle}},encoded=JSON.stringify(rec);\n  pendingAcquire={scope:b.scope,stamp:b.stamp,seq:next,pose:rec.pose,encoded};\n  s.setItem(k+':'+writer,encoded);s.setItem(k,writer);\n  if(s.getItem(k)!==writer||s.getItem(k+':'+writer)!==encoded)return false;\n  revision=next;owner={scope:b.scope,stamp:b.stamp};last=rec.pose;pendingAcquire=null;pendingSave=null;\n  // A different tab may have saved a later original observation after\n  // our final read. Never remove its per-writer bytes; the active pointer\n  // only controls visibility, not retention of private history.\n  return true\n }catch{return false}}\n function save(b,p){try{if(!b||!cabinPoint(p)||owner?.scope!==b.scope||owner.stamp!==b.stamp)return false;const s=storage(),k=key(b);\n  if(s.getItem(k)!==writer)return false;\n  const current=read(b);if(current?.writer!==writer)return false;\n  if(pendingSave&&s.getItem(k+':'+writer)===pendingSave.encoded&&current.seq===pendingSave.seq){revision=current.seq;last=current.pose;pendingSave=null;}\n  if(current.seq!==revision)return false;\n  if(last&&last.x===p.x&&last.y===p.y&&last.angle===p.angle&&current.pose.x===p.x&&current.pose.y===p.y&&current.pose.angle===p.angle)return true;\n  const point={x:p.x,y:p.y,angle:p.angle},next=revision+1,encoded=JSON.stringify({v:1,stamp:b.stamp,writer,seq:next,pose:point});\n  pendingSave={seq:next,encoded};s.setItem(k+':'+writer,encoded);if(s.getItem(k)!==writer||s.getItem(k+':'+writer)!==encoded)return false;\n  last=point;revision=next;pendingSave=null;return true\n }catch{return false}}",
        "label": "exact private archive before new observation and do not claim failed storage save"
      },
      {
        "start": 9250,
        "end": 9475,
        "before": " function retire(){try{if(owner){const s=storage(),k=key(owner);s.removeItem(k+':'+writer)}}catch{}owner=last=null}\n return Object.freeze({read,acquire,save,retire,owns:b=>!!b&&owner?.scope===b.scope&&owner.stamp===b.stamp});",
        "after": " function retire(){try{if(owner){const s=storage(),k=key(owner);s.removeItem(k+':'+writer)}}catch{}owner=last=pendingAcquire=pendingSave=null}\n function owns(b){if(!b)return false;if(owner?.scope===b.scope&&owner.stamp===b.stamp)return true;\n  const p=pendingAcquire;if(p?.scope!==b.scope||p.stamp!==b.stamp)return false;\n  try{const s=storage(),k=key(b);if(s.getItem(k)!==writer||s.getItem(k+':'+writer)!==p.encoded)return false;\n   owner={scope:b.scope,stamp:b.stamp};revision=p.seq;last=p.pose;pendingAcquire=null;pendingSave=null;return true;\n  }catch{return false}}\n return Object.freeze({read,acquire,save,retire,owns});",
        "label": "recover exact own attempted private record after lost local storage readback only"
      }
    ]
  }
});
export function compose(k,raw){let p=plans[k];if(!p||sha(raw)!==p.source)throw Error('actual original leaf');let out=applyUnsignedCabinSpans(k,raw);if(sha(out)!==p.candidate)throw Error('candidate digest');return out;}
export function applyUnsignedCabinSpans(k,raw,skipCache=false){let p=plans[k],rows=p.edits.filter(e=>!skipCache||!e.label.includes('cache edge')),t=raw;for(const e of rows){if(t.split(e.before).length!==2)throw Error('anchor '+e.label);t=t.replace(e.before,()=>e.after)}let inv=t;for(const e of [...rows].reverse()){if(inv.split(e.after).length!==2)throw Error('inverse '+e.label);inv=inv.replace(e.after,()=>e.before)}if(inv!==raw)throw Error('inverse exact');return t}
function slot(entry,n){let p=JSON.stringify('/'+n)+':"',a=entry.indexOf(p);if(a<0||entry.lastIndexOf(p)!==a)throw Error('slot');let start=a+p.length,end=entry.indexOf('"',start),before=entry.slice(start,end);return {start,end,before,raw:gunzipSync(Buffer.from(before,'base64')).toString('utf8')}}
export function composeUnsignedCabinEntry(entry){if(sha(entry)!=='50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724')throw Error('original actual packed entry');let a=slot(entry,'city2d.js'),b=slot(entry,'city2d-rebuild-vehicle-resume.js'),city=compose('city',a.raw),resume=compose('resume',b.raw),rows=[[a,city],[b,resume]].map(([q,v])=>({...q,replacement:gzipSync(Buffer.from(v),{level:9,mtime:0}).toString('base64')})).sort((x,y)=>y.start-x.start);let t=entry;for(const q of rows)t=t.slice(0,q.start)+q.replacement+t.slice(q.end);let back=t;for(const q of [...rows].reverse())back=back.slice(0,q.start)+q.before+back.slice(q.start+q.replacement.length);if(back!==entry)throw Error('inverse packed');return {entry:t,city,resume,sha:sha(t),inverseExact:true};}
