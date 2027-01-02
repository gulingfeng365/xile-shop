// Source-only B rebase from accepted actual R1263, no network or production writes.
// Reviewed #2678 V2/#2679 V3 exact literal edit groups reused unchanged.
const CONFIG={
  "versionId": "4a1afcb1-6b3b-471b-a9cf-616c2c92e4bf",
  "deploymentId": "ea276459-809b-482b-b8ab-b68c22863c9c",
  "entry": "966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d",
  "roster": "db7a96fab6c53d1f5af8e9b3bd9b5913ecac8d0fbda40cbd89716934363ea158",
  "frame": "0843209e075692f6a96fe5f8f8e969cea3edea4022af8ca88448997867d180b8",
  "city": "02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72",
  "plans": {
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
  },
  "registered": [
    [
      "// Pending historical cabins are local, not a substitute for today's on-server signed drive.\nconst unsignedCabin=unsignedCabinJournal(()=>localStorage,crypto.randomUUID());\nlet unsignedCabinBoot=null,unsignedCabinBound=null,lastCabinSave=0;\nfunction unsignedBinding(scope){return rebuilt&&unsignedCabinIdentity(society?.tradeSnapshot(),scope,i=>society.canDrive(i),rebuilt.session.pin,rebuilt.session.saved())}\n",
      "// Pending historical cabins are local, not a substitute for today's on-server signed drive.\nconst unsignedCabin=unsignedCabinJournal(()=>localStorage,crypto.randomUUID());\nlet unsignedCabinBoot=null,unsignedCabinBound=null,lastCabinSave=0;\nfunction unsignedBinding(scope){return rebuilt&&unsignedCabinIdentity(society?.tradeSnapshot(),scope,i=>society.canDrive(i),rebuilt.session.pin,rebuilt.session.saved())}\n// A local registered cabin observation is evidence only. It never enters\n// the network, native handoff, parking owner, position or resume inputs.\nfunction registeredCabinObservationJournal(storage,writer){\n const validPose=p=>!!p&&[p.x,p.y,p.angle].every(Number.isFinite);\n const samePose=(a,b)=>validPose(a)&&validPose(b)&&a.x===b.x&&a.y===b.y&&a.angle===b.angle;\n const copy=p=>({x:p.x,y:p.y,angle:p.angle});\n const makeKey=b=>'xile.registered-drive.observation.v1:'+encodeURIComponent(b.stamp);\n let binding=null,raw=null,last=null,baseline=null,seq=0,observed=false,durable=false,pending=null;\n function decode(b,s){\n  try{const q=JSON.parse(s??'null');return q?.v===1&&q.stamp===b.stamp&&typeof q.writer==='string'&&\n    Number.isSafeInteger(q.seq)&&q.seq>0&&validPose(q.pose)?q:null}catch{return null}\n }\n function observe(b,p){\n  if(!b||!validPose(p))return null;\n  let cold=null;\n  if(binding!==b.stamp){\n   binding=b.stamp;raw=null;last=null;baseline=copy(p);seq=0;observed=false;durable=false;pending=null;\n   try{raw=storage().getItem(makeKey(b));cold=decode(b,raw);if(cold)seq=cold.seq}catch{}\n   // A fresh mount of the real confirmed pose is not new movement and\n   // must not erase a prior different actual local observation.\n   if(cold){last=copy(p);return {cold:cold.pose}}\n  }\n  if(!observed&&!samePose(baseline,p))observed=true;\n  if(last&&samePose(last,p)&&durable)return null;\n  if(!observed&&raw!==null){last=copy(p);return null}\n  last=copy(p);durable=false; // actual observation remains in memory on storage failure\n  try{\n   const s=storage(),k=makeKey(b);\n   const current=s.getItem(k);\n   // A set may commit even if its readback throws. Adopt only our exact\n   // retained pending bytes; neither a rival nor an old observation may win.\n   if(pending&&current===pending.wire){raw=current;seq=pending.seq;pending=null;\n     if(samePose(decode(b,current)?.pose,last)){durable=true;return null}}\n   else if(current!==raw)return null; // another page's record wins\n   else pending=null; // exact old bytes: previous attempt did not persist\n   if(seq>=Number.MAX_SAFE_INTEGER)return null;\n   const wire=JSON.stringify({v:1,stamp:b.stamp,writer,seq:seq+1,pose:last});\n   pending={wire,seq:seq+1}; // before any potentially committing storage call\n   s.setItem(k,wire);\n   if(s.getItem(k)===wire){raw=wire;seq=pending.seq;pending=null;durable=true}\n  }catch{}\n  return null;\n }\n return Object.freeze({observe,memory:b=>binding===b?.stamp&&last?copy(last):null});\n}\nconst registeredCabinObservation=registeredCabinObservationJournal(()=>localStorage,crypto.randomUUID());\nlet registeredCabinBound=null,lastRegisteredCabinSave=0;\nfunction registeredCabinBinding(){\n if(!rebuilt||rebuilt.managed||!world63OwnerPlay||!mapEntryPainted||!car||!drivingRegistered||\n    registeredParkingReady!==drivingRegistered||society?.sessionRejected()||registeredExternalRelease||waterCommandPending||highwayStartHeld())return null;\n const session=rebuilt.session,pin=session.pin?.manifestDigest,scope=society?.visualReturnScope(),snapshot=society?.tradeSnapshot(),me=snapshot?.me;\n if(session.scene()!=='street'||!/^[a-f0-9]{64}$/.test(pin??'')||scope&&scope!==session.scope)return null;\n const q=scope&&verifiedOrdinaryDrive(snapshot,scope,i=>society.canDrive(i));\n if(q&&q.title.key===drivingRegistered&&reviewedMapIdentityReady()){\n  const b={session,scope:q.scope,cid:q.cid,generation:q.generation,titleKey:q.title.key,revision:q.revision,pin,\n    ownerPose:{...q.pose},stamp:JSON.stringify([q.scope,q.cid,q.generation,q.title.key,q.revision,pin])};\n  registeredCabinBound=b;return b;\n }\n const old=registeredCabinBound;\n // Only the original already verified same-life local cabin may keep an\n // observation during a temporary read gap. A newer role/title/revision\n // or signed map never inherits the old local view.\n if(!old||old.session!==session||old.pin!==pin||old.scope!==session.scope||scope&&scope!==old.scope||\n    old.titleKey!==drivingRegistered||me&&(me.cid!==old.cid||me.generation!==old.generation||\n    !ordinaryDrivePending(snapshot)||me.caravan?.vehicleParking?.revision!==old.revision||\n    activeDepotTitle(snapshot,i=>society.canDrive(i))?.key!==old.titleKey))return null;\n return old;\n}\nfunction rememberRegisteredCabin(force=false){\n if(!force&&(document.hidden||performance.now()-lastRegisteredCabinSave<180))return;\n const b=registeredCabinBinding();\n if(!b)return;\n const p={x,y,angle:bodyYaw};\n const observed=registeredCabinObservation.observe(b,p);\n lastRegisteredCabinSave=performance.now();\n if(observed?.cold&&!document.hidden&&!atOrdinaryDrive({pose:b.ownerPose},observed.cold)){\n   // Pure local information: do not mount, change controls or recover a\n   // coordinate. The original verified server pose remains authoritative.\n   const f=v=>Number(v).toFixed(2);\n   tell('本机上次观察位置：'+f(observed.cold.x)+'，'+f(observed.cold.y)+'；正式最近核实：'+\n     f(b.ownerPose.x)+'，'+f(b.ownerPose.y)+'。本机记录仅供核对，不会自动重放。');\n }\n}\n"
    ],
    [
      "function rememberStreetView(force=false){\n if(rebuilt){rememberUnsignedCabin(force);return}\n if(moti",
      "function rememberStreetView(force=false){\n if(rebuilt){rememberRegisteredCabin(force);rememberUnsignedCabin(force);return}\n if(moti"
    ],
    [
      "if(rebuilt){addEventListener('pagehide',()=>rememberUnsignedCabin(true));document.addEventListener('visibilitychange',()=>{if(document.hidden)rememberUnsignedCabin(true)})}\n",
      "if(rebuilt){addEventListener('pagehide',()=>rememberStreetView(true));document.addEventListener('visibilitychange',()=>{if(document.hidden)rememberStreetView(true)})}\n"
    ]
  ],
  "oldTags": [
    "r1260-narrow-ui-73e470eceedc78da",
    "r1262-readonly-scene-route-clock-a-v1"
  ],
  "tagCounts": [
    5,
    3
  ]
};
const EXPECTED={
  "candidateRosterSHA": "28aea6af7f37ac41a2ea8357b17070963a3a98c9f4ca5def4361e44a2f6ff6aa",
  "candidateFrame": {
    "sha": "8c6e0d410f1878803128dcb266c43f454e0a8fbdd1c2b2c964884d48d5364bca",
    "bytes": 36914860
  },
  "changed": [
    {
      "name": "world63-map296-entry.mjs",
      "bytes": 2918880,
      "sha": "4eaffb039693a449d839c40f55dfbdfdf21a47a212f274a932b163dc091e3b25"
    }
  ],
  "leafChanges": [
    {
      "name": "city2d.js",
      "originalSHA": "02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72",
      "candidateSHA": "0693bae5844bbc521e71b2de3ee5f702bc2b93fcf84d3d9eed22e2eb2b423fd6",
      "gzipReplacementSHA": "e06535ae5f553d217bfaf1137fc06304fbe56eee6daba6cc1c2d59069174887f",
      "oldBytes": 961683,
      "newBytes": 962746
    },
    {
      "name": "city2d-rebuild-vehicle-resume.js",
      "originalSHA": "798699137d565acf6014ce37048ff662b935c2681624917ef574cab4ceedd3f9",
      "candidateSHA": "e46f4d78eca611b7840aa8eb1cc45498f5ba2250bc13dff1fa87aa5511dc5b6d",
      "gzipReplacementSHA": "86c18831e853d1def9f4cf68b3ac836125719a51488302c7a6ee9cb3f6e78744",
      "oldBytes": 9666,
      "newBytes": 12151
    }
  ]
};
export const exactR1263B=Object.freeze({versionId:'4a1afcb1-6b3b-471b-a9cf-616c2c92e4bf',deploymentId:'ea276459-809b-482b-b8ab-b68c22863c9c',mainModule:'world63-map296-entry.mjs',roster:CONFIG.roster,sourceFrame:CONFIG.frame,candidateRoster:EXPECTED.candidateRosterSHA,candidateFrame:EXPECTED.candidateFrame.sha,bindingCount:91,bindingDigest:'27aaab1168fe166bf6ba8d0a821540a4cfc5d4720dbb4a70fb618685cfe12fd9',settingsDigest:'0c30de5b74705d1029a1e755173e7b1a015cb8eeb07955ceae127d13d4e7497b',runtimeDigest:'bb52ec22e802d2ff250fa11e51092091baa6a33199dfe5d83023165830d0bc86',scriptEtag:'aed4c2e7be798acf8729417d51cd2768a044661fec8ee315bc096379d0042d81'});
async function computeB(modules,config,full){
 const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),ck=(x,m)=>{if(!x)throw Error(m)},sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
 const rows=async()=>{const out=[];for(const name of [...modules.keys()].sort()){const s=modules.get(name),b=enc.encode(s);out.push({name,bytes:b.byteLength,sha:await sha(b)});}return out;};
 const frame=async roster=>{const total=roster.reduce((n,q)=>n+enc.encode(JSON.stringify([q.name,q.bytes,'application/javascript+module'])+'\n').byteLength+q.bytes,0),buf=new Uint8Array(total);let at=0;for(const q of roster){const h=enc.encode(JSON.stringify([q.name,q.bytes,'application/javascript+module'])+'\n'),b=enc.encode(modules.get(q.name));buf.set(h,at);at+=h.byteLength;buf.set(b,at);at+=b.byteLength;}return{sha:await sha(buf),bytes:total};};
 const original=await rows();let originalFrame=null;if(full){ck(original.length===72&&await sha(JSON.stringify(original)+'\n')===config.roster,'actual R1263 roster');originalFrame=await frame(original);ck(originalFrame.sha===config.frame,'actual original full frame');}
 const entryName='world63-map296-entry.mjs',entry=modules.get(entryName);ck(await sha(entry)===config.entry,'actual R1263 modern wrapper');
 const slot=n=>{const a=JSON.stringify('/'+n)+':"',p=entry.indexOf(a);ck(p>=0&&entry.lastIndexOf(a)===p,'unique packed '+n);const start=p+a.length,end=entry.indexOf('"',start),encoded=entry.slice(start,end);return{n,start,end,encoded};};
 const gzipDecode=async s=>{const b=Uint8Array.from(atob(s),c=>c.charCodeAt(0));return dec.decode(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());};
 const gzipEncode=async s=>{const b=new Uint8Array(await new Response(new Blob([enc.encode(s)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let o='';for(let i=0;i<b.length;i+=16384)o+=String.fromCharCode(...b.subarray(i,i+16384));return btoa(o);};
 function apply(s,p,label){let t=s;const pos=[];for(const [before,after]of p){const at=t.indexOf(before);ck(at>=0&&t.lastIndexOf(before)===at,'unique '+label);pos.push({at,before,after});t=t.slice(0,at)+after+t.slice(at+before.length);}let inv=t;for(const q of pos.reverse()){ck(inv.slice(q.at,q.at+q.after.length)===q.after,'inverse '+label);inv=inv.slice(0,q.at)+q.before+inv.slice(q.at+q.after.length);}ck(inv===s,'exact source inverse '+label);return t;}
 const city=slot('city2d.js'),resume=slot('city2d-rebuild-vehicle-resume.js');city.raw=await gzipDecode(city.encoded);resume.raw=await gzipDecode(resume.encoded);
 ck(await sha(city.raw)===config.city&&await sha(resume.raw)===config.plans.resume.source,'actual R1263 original leaves');
 let semantic=city.raw;for(const [i,tag]of config.oldTags.entries()){ck(semantic.split(tag).length-1===config.tagCounts[i],'current released cache reference count');semantic=semantic.split('-'+tag).join('');}ck(await sha(semantic)===config.plans.city.source,'actual city only previous cache and no semantic change');
 const edits=config.plans.city.edits.map(q=>[q.before,q.after]),rEdits=config.plans.resume.edits.map(q=>[q.before,q.after]);
 city.next=apply(apply(city.raw,config.registered,'registered'),edits,'unsigned');const reverse=apply(apply(city.raw,edits,'unsigned reverse'),config.registered,'registered reverse');ck(city.next===reverse,'two independent groups commute');
 resume.next=apply(resume.raw,rEdits,'resume');ck(await sha(resume.next)===config.plans.resume.candidate,'exact prior resume source');
 for(const [i,tag]of config.oldTags.entries())ck(city.next.split(tag).length-1===config.tagCounts[i],'released cache preserved');
 const changes=[];for(const q of [city,resume]){q.replacement=await gzipEncode(q.next);ck(await gzipDecode(q.replacement)===q.next,'gzip exact');changes.push({name:q.n,originalSHA:await sha(q.raw),candidateSHA:await sha(q.next),gzipReplacementSHA:await sha(Uint8Array.from(atob(q.replacement),c=>c.charCodeAt(0))),oldBytes:enc.encode(q.raw).byteLength,newBytes:enc.encode(q.next).byteLength});}
 const ordered=[city,resume].sort((a,b)=>b.start-a.start);let packed=entry;for(const q of ordered)packed=packed.slice(0,q.start)+q.replacement+packed.slice(q.end);let inverse=packed;for(const q of [...ordered].reverse())inverse=inverse.slice(0,q.start)+q.encoded+inverse.slice(q.start+q.replacement.length);ck(inverse===entry,'complete exact packed inverse');
 modules.set(entryName,packed);const candidate=await rows(),changed=candidate.filter((q,i)=>q.sha!==original[i].sha),candidateFrame=full?await frame(candidate):null;ck(changed.length===1,'only packed entry changed');
 return{originalFrame,originalRoster:full?original:null,candidateRoster:full?candidate:null,candidateRosterSHA:full?await sha(JSON.stringify(candidate)+'\n'):null,candidateFrame,changed,leafChanges:changes,sourceOnly:true,mayDeploy:false,officialAcceptance:false,requiredMainModule:entryName,packedInverse:true,registeredAndUnsignedBothOrders:true};
}
function exactResult(o){if(JSON.stringify(o.changed)!==JSON.stringify(EXPECTED.changed)||JSON.stringify(o.leafChanges)!==JSON.stringify(EXPECTED.leafChanges))throw Error('candidate exact source mismatch');}
export async function stageR1263BForInspection(entry){const modules=new Map([['world63-map296-entry.mjs',entry]]);const proof=await computeB(modules,CONFIG,false);exactResult(proof);return{modules,proof};}
export async function prepareR1263B({originalModules,observed}){
 const p=exactR1263B;if(!(originalModules instanceof Map)||observed?.versionId!==p.versionId||observed?.deploymentId!==p.deploymentId||observed?.mainModule!==p.mainModule||observed?.percentage!==100||observed?.bindingCount!==p.bindingCount||observed?.bindingDigest!==p.bindingDigest||observed?.settingsDigest!==p.settingsDigest||observed?.runtimeDigest!==p.runtimeDigest||observed?.scriptEtag!==p.scriptEtag||observed?.keepOriginalAssets!==true)throw Error('exact original and metadata required');
 const modules=new Map(originalModules),proof=await computeB(modules,CONFIG,true);exactResult(proof);if(proof.candidateRosterSHA!==EXPECTED.candidateRosterSHA||JSON.stringify(proof.candidateFrame)!==JSON.stringify(EXPECTED.candidateFrame))throw Error('candidate full frame mismatch');return{modules,proof};
}
