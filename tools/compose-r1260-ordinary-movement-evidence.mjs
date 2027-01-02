// R1260 ordinary original observed movement evidence, no new authority or formal route.
import{createHash}from'node:crypto';const sha=x=>createHash('sha256').update(x).digest('hex');
export const pins=Object.freeze({
  "source": "999851e743676f2434096668991f8e04d6ad48eaacc75ff15594625b64e4dd2a",
  "candidate": "21894888aa3b7ca0dc522cfcfd8ff6ee348b68da0ac8dff527aaeb7e9aca9ba2",
  "rawInverse": true,
  "actualEntry": "50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724",
  "edits": [
    {
      "start": 7919,
      "end": 7964,
      "beforeSHA": "75951fb2ac2b993c92f626f9c3c7710fb735d9a010c90d44229b2b65d68c6676",
      "afterSHA": "265d05f3b6484a7528b6c60d149ecfc7e73b09d02cb33129829c10ce58dc2cdd",
      "label": "durable refusal marker only reduces continuation authority"
    },
    {
      "start": 10891,
      "end": 11047,
      "beforeSHA": "75301b8bf259a66701706cb67147322f92e5f56700d6ae17f4135c26c45c83dc",
      "afterSHA": "90b943e8074fcc76ac31f21feae1dceabab20b9eca7e52cc03c9161de848a818",
      "label": "exact original observation can be durable read-only refusal"
    },
    {
      "start": 56769,
      "end": 56861,
      "beforeSHA": "48f548f627f666d6f3af37c1c6884703bf8e6c81388b4988ae097cf8842bb749",
      "afterSHA": "efa352f9348db596ed3412476b46fd7b59269247c15e9db45f238e7aa846b896",
      "label": "retired local draft remains private read-only across refresh"
    },
    {
      "start": 56872,
      "end": 56946,
      "beforeSHA": "b1dd67fa89bc23196cb5b8340d56a7d337d7cd5b45c1465117a6f70065bffdb1",
      "afterSHA": "87ae59ddceb60525963a3692ce9082ce3bb70ce9a0f55fff7d264ea4f9e143c5",
      "label": "preserve refusal on same original attempted outbox"
    },
    {
      "start": 57187,
      "end": 57213,
      "beforeSHA": "5314a82827da2269e4757303230c554e004033b1d7268bd7ac9d4e07ec7d30c7",
      "afterSHA": "aa047291f0422870f363cf201625f22b362f9a7e116a3ff1081746dda9c2b766",
      "label": "same original movement evidence never mixes another actual scene"
    },
    {
      "start": 63019,
      "end": 63119,
      "beforeSHA": "1e594d61d12fe4ff5b634c7cb61ad113f6fae6c2c6d257e9a73409647557ae19",
      "afterSHA": "f0783a1278ed351041ae8398ba6ef0ddd161ae7be9656453b43816b6a3d10b33",
      "label": "cold transport cannot inherit a refused movement"
    },
    {
      "start": 64654,
      "end": 64702,
      "beforeSHA": "0e6df22b82c91277407c2b8e9b2b5842959004d58d631ad13749488bce7f8ebe",
      "afterSHA": "28cef6ec4f67661688d6aee60498feb2780d65f30ae7ac4a9593b11b73c6b20d",
      "label": "cold same owner includes indoor door and level"
    },
    {
      "start": 65580,
      "end": 65696,
      "beforeSHA": "88155471e0d83c49736fbd0ad5b3b62064336e11ff32146cf36c7bcee0e6d890",
      "afterSHA": "fda8f7eebb5fbc3f485d3bf254abc128ac2225a8c4d66d3ceb2b41906e82f1a8",
      "label": "cold refusal marker never becomes unknown replay"
    },
    {
      "start": 65719,
      "end": 65787,
      "beforeSHA": "6e155903dd0ecb962d2ff74de362d5a8b1bda6c0dc1ec0523e3b7172ce218641",
      "afterSHA": "cf96fca3361b8b7f1189051c22a6be23484fc2abbf2e96b62ee3c7eb9223c632",
      "label": "cold refused observation cannot be promoted to accepted tail"
    },
    {
      "start": 67431,
      "end": 67483,
      "beforeSHA": "5d3623abaf64a7f6b0a410c3897fa9277c52612bfe42564665fd78a70d233cae",
      "afterSHA": "e30b30ba00eba778ad8326e8866ba376497b3e698b7efdfd2cacb48b23fd83e6",
      "label": "cold unmatched original record is kept as historical instead of deleted"
    },
    {
      "start": 88861,
      "end": 89206,
      "beforeSHA": "b4a86e07bbca88808fa54fb9309dac0335b3fa8c1b8968d1afb19645a0a05258",
      "afterSHA": "39e008151c6cb77db8ae4a9cf9712f84554bb52ca9ee707f02e5c7cbb8854379",
      "label": "stale paced read cannot discard or falsely fault a newer original pose"
    },
    {
      "start": 91247,
      "end": 91303,
      "beforeSHA": "033581df39ab88d52b21e192f2d0204759b3442582f955b22cd8e49605fb66dc",
      "afterSHA": "68103caaa5f86f1d16ac2764febb1d35fcbfc346f382875f5d9f83e4f5703850",
      "label": "one exact attempted request archive reason"
    },
    {
      "start": 92638,
      "end": 92691,
      "beforeSHA": "a1eb80165d730028bb93b3754fbd15d8a5ae5a2579f97ea40dd7d20243f6ce27",
      "afterSHA": "7dec8176004687509048fc084017495d79b39c15ad6866b442827e3f4722f1cc",
      "label": "storage retry does not request manual recheck"
    },
    {
      "start": 93588,
      "end": 93780,
      "beforeSHA": "6c81e800d1fc625b7710211ed490dae4a13e2b6172ec5f376ed4bf433e575562",
      "afterSHA": "997c856f8a9a336ee44638c3ca1d31f6f0c8e7256b2eb2661ec5e72c0a5499fa",
      "label": "never clear actual local ordinary tail on genuine other-transport negative"
    },
    {
      "start": 94223,
      "end": 94374,
      "beforeSHA": "5832d2510ffbdf715b1fed2438a802adc44f6402b3ed724115000cd3d9341bbf",
      "afterSHA": "c095ef3dbef18301dfed78d5f0f3afc54fe761dc3d6ad9365983036edfea94d6",
      "label": "same-life stale ground uses original read-first recovery; other scene quarantined"
    },
    {
      "start": 95447,
      "end": 95520,
      "beforeSHA": "74d1800eb95b641910634d7676a459566331b40d9f4d99549c149f1446d2656a",
      "afterSHA": "3a66cfb60cd54870f8acbb235527acb358175a7e33ce061907dafc07ce8d6bf2",
      "label": "paused genuine same owner remains automatic"
    },
    {
      "start": 95577,
      "end": 95707,
      "beforeSHA": "a2a51c158103ccabc033ed794083708f375927828e4499050b059d369178b42e",
      "afterSHA": "56e17ad2dd2d4c6fd4c977ec551194de2f6b9b6a4bd677255238a751b2da9e51",
      "label": "unspecified negative no speculative rollback or unapproved retry"
    },
    {
      "start": 100606,
      "end": 100792,
      "beforeSHA": "de70d91e034027eef5f356b84bba20262a5165ddb761333336b4f47cbb1ecf77",
      "afterSHA": "c7ad4ef9db060e08a2fc6bbe813f662bd6629d641c3783eccc7d8cedde7f8ae3",
      "label": "actual temporary map read errors stay automatically recoverable"
    },
    {
      "start": 102129,
      "end": 102268,
      "beforeSHA": "8c45ca317ba6fba5d2328f3e52db7954a4d35de6ebfd1d1a6a531fe125b167b3",
      "afterSHA": "43dd8a65b9e7c45c0bacbab7aa0452083c3c2643cbd867a477b6943bcbed4e3b",
      "label": "unresolved fault finally never clears actual outbox"
    },
    {
      "start": 104771,
      "end": 104991,
      "beforeSHA": "51a141c333d571409929f1987a585b5fffb38743884c50511081a2c0c4b358a0",
      "afterSHA": "1cc9ed61f1e3632a9b6f15d308e98bedfffd04da458cf685c4186115391d9762",
      "label": "retire recovery does not erase original movement evidence"
    },
    {
      "start": 105563,
      "end": 116081,
      "beforeSHA": "3520c3efd0611179e4ae9677cdbeab5d3cc148a800d841e77a25cc8a6a7462fe",
      "afterSHA": "fe5e651f7f18a4973768dff0d43b2ec92f3e35f087c37abe92795af7ebe3d69e",
      "label": "ordinary read recovery retains its own fault and no unchanged read rewinds local suffix"
    },
    {
      "start": 153647,
      "end": 153720,
      "beforeSHA": "72bbf83fee68ce49297305c65c3484e60e719f841e057583a677c11a2f724bbb",
      "afterSHA": "ac1a71aff0d60407608732f7282750e8dc108ee03d8e4652742dce98cf0bdea5",
      "label": "held-link cold explicit refusal cannot infer accepted original"
    },
    {
      "start": 155769,
      "end": 155882,
      "beforeSHA": "dd26e1c13e7fbb22e2e0ce96c49ff46b7b0fa3cd179292809dc71d4d2af7e5bf",
      "afterSHA": "359be2e4f983b9278b8735e4cb64c234002f5fbf8a4e04de0d5f29365c889293",
      "label": "held-link cold observation has no new continuation authority"
    }
  ]
});
export const edits=Object.freeze([
  {
    "start": 7919,
    "end": 7964,
    "before": "value.draft!==undefined&&value.draft!==true||",
    "after": "value.draft!==undefined&&value.draft!==true||\n      value.readOnlyRefusal!==undefined&&(value.readOnlyRefusal!==true||value.draft===true)||",
    "label": "durable refusal marker only reduces continuation authority"
  },
  {
    "start": 10891,
    "end": 11047,
    "before": "  write(before,request,tail,draft=false){\n   try{\n    const value={scope,pin,saved:before,request,tail,...stable?{life:stable}:{},...draft?{draft:true}:{}};",
    "after": "  write(before,request,tail,draft=false,readOnlyRefusal=false){\n   try{\n    const value={scope,pin,saved:before,request,tail,...stable?{life:stable}:{},...draft?{draft:true}:{},...readOnlyRefusal?{readOnlyRefusal:true}:{}};",
    "label": "exact original observation can be durable read-only refusal"
  },
  {
    "start": 56769,
    "end": 56861,
    "before": "return (draftStored=outbox.write(candidate.saved,head,points.slice(512),true)||draftStored);",
    "after": "if(candidate.retainOnly===true||candidate.readOnlyRefusal===true){const kept=outbox.write(candidate.saved,head,points.slice(512),false,true);if(kept)draftStored=false;return kept;}\n      return (draftStored=outbox.write(candidate.saved,head,points.slice(512),true)||draftStored);",
    "label": "retired local draft remains private read-only across refresh"
  },
  {
    "start": 56872,
    "end": 56946,
    "before": "if(candidate)return outbox.write(candidate.saved,candidate.request,steps);",
    "after": "if(candidate)return outbox.write(candidate.saved,candidate.request,steps,false,candidate.readOnlyRefusal===true||candidate.retainOnly===true);",
    "label": "preserve refusal on same original attempted outbox"
  },
  {
    "start": 57187,
    "end": 57213,
    "before": "  function persistDraft(){",
    "after": "  // Preserve only the original owner's local path. If another genuine\n  // scene has installed a newer checkpoint, do not append that scene's\n  // current steps to the historical original request. Its prior attempted\n  // durable record remains the authority for its own private evidence.\n  function preserveOriginalOrdinaryEvidence(candidate,archiveReason=null){\n    if(!candidate?.saved||!candidate?.request)return false;\n    const b=candidate.saved,r=candidate.request;\n    const sameScene=saved?.scene===b.scene&&(b.scene!=='indoor'||saved.door===b.door&&saved.level===b.level);\n    const originalBase=saved===b||sameScene&&saved.seq===b.seq&&saved.motionMs===b.motionMs&&same(saved.point,b.point);\n    const originalPrefix=sameScene&&saved.seq===b.seq+1&&(same(saved.point,r.points.at(-1))||r.acceptPrefix===true&&r.points.some(p=>same(saved.point,p)));\n    const readOnly=candidate.readOnlyRefusal===true||candidate.retainOnly===true;\n    let kept=false;\n    if(originalBase||originalPrefix){\n      if(candidate.localDraft){const points=steps.length?steps:r.points;kept=outbox.write(b,{...r,points:points.slice(0,512)},points.slice(512),!readOnly,readOnly);if(kept)draftStored=!readOnly;}\n      else kept=persistMovement(candidate);\n    }\n    else{\n      const previous=outbox.read(),points=candidate.localDraft?r.points.slice(0,512):r.points;\n      kept=!!previous&&previous.saved.seq===b.seq&&previous.saved.scene===b.scene&&previous.saved.motionMs===b.motionMs&&\n        (b.scene!=='indoor'||previous.saved.door===b.door&&previous.saved.level===b.level)&&same(previous.saved.point,b.point)&&\n        previous.request.seq===r.seq&&previous.request.acceptPrefix===r.acceptPrefix&&!!previous.draft===!!(candidate.localDraft&&!readOnly)&&!!previous.readOnlyRefusal===readOnly&&\n        previous.request.points.length===points.length&&previous.request.points.every((p,i)=>same(p,points[i]));\n    }\n    if(!kept&&readOnly){\n      // Best-effort fence of the exact prior attempted bytes if replacing\n      // the larger latest tail failed. Do not claim the new tail was stored.\n      const previous=outbox.read(),h=candidate.localDraft?r.points.slice(0,512):r.points;\n      if(previous&&!previous.readOnlyRefusal&&previous.saved.seq===b.seq&&previous.saved.motionMs===b.motionMs&&\n         previous.saved.scene===b.scene&&(b.scene!=='indoor'||previous.saved.door===b.door&&previous.saved.level===b.level)&&\n         same(previous.saved.point,b.point)&&previous.request.seq===r.seq&&previous.request.acceptPrefix===r.acceptPrefix&&\n         previous.request.points.length===h.length&&previous.request.points.every((p,i)=>same(p,h[i])))\n        outbox.archiveOrdinary('original-refusal-prior-observation-storage-failed');\n    }\n    if(kept&&archiveReason)return outbox.archiveOrdinary(archiveReason)===true;\n    return kept;\n  }\n  function persistDraft(){",
    "label": "same original movement evidence never mixes another actual scene"
  },
  {
    "start": 63019,
    "end": 63119,
    "before": "if(coldLinkGround()&&priorBase(pending)){coldPriorOrdinary=pending;outbox.fenceOrdinary(actualLink);",
    "after": "if(pending?.readOnlyRefusal===true&&coldLinkGround()){outbox.archiveOrdinary('read-only-original-refusal-with-transport');pending=null;}\n    if(coldLinkGround()&&priorBase(pending)){coldPriorOrdinary=pending;outbox.fenceOrdinary(actualLink);",
    "label": "cold transport cannot inherit a refused movement"
  },
  {
    "start": 64654,
    "end": 64702,
    "before": "if(sameBase&&saved.scene===pending.saved.scene){",
    "after": "if(sameBase&&saved.scene===pending.saved.scene&&(saved.scene!=='indoor'||saved.door===pending.saved.door&&saved.level===pending.saved.level)){",
    "label": "cold same owner includes indoor door and level"
  },
  {
    "start": 65580,
    "end": 65696,
    "before": "movementFault={saved,request:pending.request,awaitingCommit:true};\n            fault='上次本机到达的位置待同步，已保留。请重新核对原位置回执。';",
    "after": "movementFault={saved,request:pending.request,...pending.readOnlyRefusal===true?{readOnlyRefusal:true}:{awaitingCommit:true,coldObservation:true}};\n            fault='上次本机到达的位置待同步，已保留，正在自动核对。';",
    "label": "cold refusal marker never becomes unknown replay"
  },
  {
    "start": 65719,
    "end": 65787,
    "before": "      }else if(outcome==='restore'&&!nativePending&&!pending.draft&&",
    "after": "      }else if(pending.readOnlyRefusal===true){\n        outbox.archiveOrdinary('read-only-original-refusal-owner-changed');\n      }else if(outcome==='restore'&&!nativePending&&!pending.draft&&",
    "label": "cold refused observation cannot be promoted to accepted tail"
  },
  {
    "start": 67431,
    "end": 67483,
    "before": "      }else if(outcome==='reconnect')outbox.clear();",
    "after": "      }else if(outcome==='reconnect')outbox.archiveOrdinary('original-ordinary-owner-changed-on-reload');",
    "label": "cold unmatched original record is kept as historical instead of deleted"
  },
  {
    "start": 88861,
    "end": 89206,
    "before": "      const batch=ordinaryBatch(before,steps);\n      const prior={action:'move',seq:before.seq,points:batch.points};\n      if(saved!==before||movementRecovery(before,prior,current)!=='restore'||\n        p.seq!==before.seq||!same(p.point,before.point)||p.motionMs!==before.motionMs){\n        fault='角色位置已变化。本机实际尾迹保留，请重新连接核对。';return null;\n      }",
    "after": "      // A fresh read that outlives a real local owner transition is stale\n      // evidence, not a new fault on the newer checkpoint. No POST yet.\n      if(saved!==before){paceNotBefore=performance.now()+250;return null;}\n      if(!steps.length)return null;\n      const batch=ordinaryBatch(before,steps);\n      const prior={action:'move',seq:before.seq,points:batch.points};\n      if(movementRecovery(before,prior,current)!=='restore'||\n        p.seq!==before.seq||!same(p.point,before.point)||p.motionMs!==before.motionMs){\n        // verifiedMovementRead already bound the exact original local life.\n        // A new same-scene owner checkpoint is a read-only draft resolver;\n        // an actual other transport/scene cannot inherit old local steps.\n        const sameScene=p.scene===before.scene&&(p.scene!=='indoor'||p.door===before.door&&p.level===before.level);\n        const otherScene=!sameScene||current.parkArrivalPending===true||!!current.journey?.pose||inTransit(current.air)||inTransit(current.link);\n        if(otherScene){const draft=newDraft();draft.retainOnly=true;\n          if(!preserveOriginalOrdinaryEvidence(draft,'original-owner-scene-changed-before-send'))movementFault=draft;\n          fault='原角色已有另一核实场景，本机行走记录单独保留。';return null;}\n        movementFault=newDraft();\n        fault='原角色位置有新回执，正在自动核对本机实际行走记录。';return null;\n      }",
    "label": "stale paced read cannot discard or falsely fault a newer original pose"
  },
  {
    "start": 91247,
    "end": 91303,
    "before": "    const points=batch?batch.points:steps.splice(0,512);",
    "after": "    let archiveMoveReason=null;\n    const points=batch?batch.points:steps.splice(0,512);",
    "label": "one exact attempted request archive reason"
  },
  {
    "start": 92638,
    "end": 92691,
    "before": "fault='本机位置仍已保留，暂不能安全记录提交状态。请重新核对后续步行。';return false;",
    "after": "fault='本机位置仍已保留，正在自动恢复行走记录。';return false;",
    "label": "storage retry does not request manual recheck"
  },
  {
    "start": 93588,
    "end": 93780,
    "before": "            steps=[];queuedMotionDistance=0;position=[...saved.point];\n            if(saved.scene==='street')street=[...saved.point];\n            fault='角色当前已有交通行程。已保留核实位置，请重新连接。';return false",
    "after": "            if(action==='move'){\n              // Genuine other-scene owner: keep all observed points and\n              // local display. Do not submit that historical path in the\n              // actual ongoing transport even if it remains visible here.\n              preserveFlight=true;\n              if(reply.ordinaryLocalLife===initial.ordinaryLocalLife&&/^[a-f0-9]{64}$/.test(initial.ordinaryLocalLife??''))\n                archiveMoveReason='original-transport-active-after-send';\n              fault='原角色已有交通行程，原本机行走记录单独保留。';return false;\n            }\n            steps=[];queuedMotionDistance=0;position=[...saved.point];\n            if(saved.scene==='street')street=[...saved.point];\n            fault='角色当前已有交通行程。已保留核实位置，请重新连接。';return false",
    "label": "never clear actual local ordinary tail on genuine other-transport negative"
  },
  {
    "start": 94223,
    "end": 94374,
    "before": "               reply.parkArrivalPending===true){\n              fault='角色位置已变化，请重新连接核对当前位置。';return false\n            }\n            if(['blocked-street'",
    "after": "               reply.parkArrivalPending===true){\n              preserveFlight=true;\n              const old=ordinaryFlight?.saved,life=/^[a-f0-9]{64}$/.test(initial.ordinaryLocalLife??'')&&reply.ordinaryLocalLife===initial.ordinaryLocalLife;\n              const sameScene=old&&p.scene===old.scene&&(p.scene!=='indoor'||p.door===old.door&&p.level===old.level);\n              if(life&&saved===old&&sameScene&&!reply.parkArrivalPending&& !reply.journey?.pose&&!inTransit(reply.air)&&!inTransit(reply.link)){\n                // Only the original exact request can be resolved by the\n                // existing read-first owner recovery. Do not claim negative.\n                movementFault={saved:old,request,definiteRefusal:false,awaitingCommit:true};\n                fault='原角色位置回执发生变化，正在自动核对本机行走记录。';return false;\n              }\n              if(life&&!sameScene||life&&reply.parkArrivalPending)archiveMoveReason='original-owner-scene-changed-after-send';\n              fault='原角色位置尚未对应本机行走记录，本机位置没有被清空。';return false;\n            }\n            if(['blocked-street'",
    "label": "same-life stale ground uses original read-first recovery; other scene quarantined"
  },
  {
    "start": 95447,
    "end": 95520,
    "before": "fault=timingRefusal&&reply.reason==='paused'?'世界已暂停，本机实际位置已保留，恢复后请重新核对。':",
    "after": "fault=timingRefusal&&reply.reason==='paused'?'世界已暂停，本机实际位置已保留，恢复后自动核对。':",
    "label": "paused genuine same owner remains automatic"
  },
  {
    "start": 95577,
    "end": 95707,
    "before": "                '位置未同步，已保留本机到达位置，请重新核对。';return false\n            }\n          }else if(['enter','exit','level'].includes(action)){",
    "after": "                '位置未同步，已保留本机到达位置，正在自动核对。';return false\n            }\n            // A different verified negative reason is not an accepted\n            // current foot or permission to erase the actual local tail.\n            // The original owner has explicitly refused it: retain exact\n            // evidence, do not use restore() to roll the display backward\n            // and do not invent a retry/new position authorization.\n            preserveFlight=true;\n            if(reply.ordinaryLocalLife===initial.ordinaryLocalLife&&/^[a-f0-9]{64}$/.test(initial.ordinaryLocalLife??'')){\n              movementFault={saved,request,readOnlyRefusal:true};\n              fault='本机实际行走记录已保留，正在自动核对原位置。';return false;\n            }\n            fault='原位置回执尚未确认，本机实际行走记录单独保留。';return false;\n          }else if(['enter','exit','level'].includes(action)){",
    "label": "unspecified negative no speculative rollback or unapproved retry"
  },
  {
    "start": 100606,
    "end": 100792,
    "before": "if(recoveryError instanceof TypeError||[408,429,502,503,504].includes(recoveryError?.status))\n              movementFault={saved,request,definiteRefusal,awaitingCommit:!definiteRefusal};",
    "after": "if(recoveryError instanceof TypeError||temporaryMapFailure(recoveryError)||[408,429,500,502,503,504].includes(recoveryError?.status)||recoveryError?.message==='actor map window superseded')\n              movementFault={saved,request,definiteRefusal,awaitingCommit:!definiteRefusal};",
    "label": "actual temporary map read errors stay automatically recoverable"
  },
  {
    "start": 102129,
    "end": 102268,
    "before": "        if(preserveFlight)persistMovement(ordinaryFlight);\n        else if(movementFault?.request===request)persistMovement(movementFault);",
    "after": "        if(preserveFlight||fault&&movementFault?.request!==request){\n          // No unresolved ordinary fault may erase the actual attempted\n          // request and later observed tail. Only a proven old scene is\n          // archived under the exact original life; an archive failure\n          // leaves the existing local record untouched instead of clear().\n          const original=movementFault?.request===request?movementFault:ordinaryFlight;\n          // A proven foreign scene is read-only before the durable write;\n          // a failed archive must never leave a new attempted marker.\n          if(original&&archiveMoveReason)original.retainOnly=true;\n          if(!preserveOriginalOrdinaryEvidence(original,archiveMoveReason)&&original&&!movementFault){\n            if(archiveMoveReason)original.retainOnly=true;else original.readOnlyRefusal=true;movementFault=original;\n            fault='本机实际行走记录仍在，正在自动恢复存储。';\n          }\n        }\n        else if(movementFault?.request===request)persistMovement(movementFault);",
    "label": "unresolved fault finally never clears actual outbox"
  },
  {
    "start": 104771,
    "end": 104991,
    "before": "  function retireMovementFault(preserve=false){\n    if(preserve)persistMovement(movementFault);else outbox.clear();\n    movementFault=null;retainedFlight=null;draftStored=false;\n    fault='角色位置仍未同步。请重新连接，已确认的位置已保留。';\n  }",
    "after": "  function retireMovementFault(preserve=false){\n    // Retirement ends this owner's recovery attempt, not the local\n    // observation history. An actual rival/refused result must never\n    // turn the old request into a new walk or erase its later tail.\n    movementFault.retainOnly=true;\n    if(!preserveOriginalOrdinaryEvidence(movementFault,preserve?null:'original-movement-recovery-conflict')){\n      // Failed persistence is not successful retirement. No new owner write.\n      movementFault.retainOnly=true;\n      fault='本机实际行走记录仍在，正在自动恢复存储。';return false;\n    }\n    movementFault=null;retainedFlight=null;draftStored=false;\n    fault='角色位置仍未同步，本机实际行走记录单独保留。';\n  }",
    "label": "retire recovery does not erase original movement evidence"
  },
  {
    "start": 105563,
    "end": 116081,
    "before": "  async function recoverMovementFault(stillCurrent=()=>true,automatic=false){\n    if(!canRecoverMovement()||locked||sending||!stillCurrent())return false;\n    const candidate=movementFault,before=candidate.saved,request=candidate.request;\n    if(candidate.lateRefusal){\n      if(candidate.lateRefusal==='denied'){retireMovementFault(true);return false}\n      if(candidate.lateRefusal==='cas'&&candidate.retryUsed)deferRejectedWalk(candidate);\n      if(candidate.retryUsed&&candidate.lateRefusal==='timing'){\n        candidate.retryUsed=false;candidate.pauseNextAt=performance.now()+1000;\n      }\n      candidate.timingRefusal=candidate.lateRefusal==='timing';\n      candidate.definiteRefusal=true;candidate.awaitingCommit=false;\n      candidate.lateRefusal=null;\n    }\n    if(performance.now()<(candidate.pauseNextAt??0))return false;\n    // Manual/visibility recovery already consumes the one pending\n    // automatic check; an insufficient clock or read failure never loops.\n    if(candidate.autoTimeAt!==undefined)candidate.autoTimeUsed=true;\n    locked=true;\n    try{\n      let current;\n      try{current=await visibleWalkRead()}\n      catch(e){\n        if(candidate.awaitingCommit&&before.scene==='street'&&\n           (e instanceof SyntaxError||[409,500].includes(e?.status)))return false;\n        throw e;\n      }\n      const p=verifiedMovementRead(current);\n      if(candidate.lateRefusal||globalThis.document?.hidden||!stillCurrent())return false;\n      if(candidate.definiteRefusal)expectRevision(current.journey?.pin,pin);\n      const result=movementRecovery(before,request,current);\n      // The original single-CAS move may have committed its exact endpoint\n      // or an explicitly negotiated contiguous prefix. An unchanged real\n      // checkpoint is also safe. Another page's unrelated later position or\n      // a different scene/transport cannot inherit this movement.\n      const unchanged=p.seq===before.seq&&same(p.point,before.point);\n      const prefix=request.acceptPrefix===true&&p.seq===before.seq+1&&\n        request.points.some(point=>same(point,p.point));\n      if(saved.seq!==before.seq||!same(saved.point,before.point)||current.parkArrivalPending===true||\n         candidate.definiteRefusal&&!unchanged||result==='reconnect'||!unchanged&&!prefix&&result!=='committed'){\n        retireMovementFault(true);return false;\n      }\n      if(candidate.localDraft){\n        // An unattempted draft is local, never a negative owner receipt.\n        // The fresh verified original unchanged life and exact base permit\n        // a NEW ordinary bounded path, not a replay of an attempted POST.\n        // No direct POST here; normal advance/flush records the attempted\n        // marker atomically first and uses every existing owner check.\n        if(result==='committed'){\n          // Another same-life page may independently complete exactly\n          // this local, never-attempted endpoint while our draft is open.\n          // Adopt the real current position, not a fabricated receipt for\n          // this tab, and never submit our old draft.\n          const display=lot?lot.point:street;\n          if(!await world.ensure(...display)||!stillCurrent()||!world.ready(...display))return false;\n          const index=uniqueWalkPrefix(steps,p.point);\n          if(index<0){retireMovementFault(true);return false;}\n          saved=p;steps=steps.slice(index+1);queuedMotionDistance=distanceAlong(p.point,steps);\n          movementFault=null;fault=null;draftStored=false;if(steps.length)persistDraft();else outbox.clear();\n          onChange('movement-time-synced');return true;\n        }\n        // A visibility change while reading is not a refusal. Keep the same\n        // unattempted draft for the next foreground verification.\n        if(!stillCurrent())return false;\n        if(!unchanged||p.motionMs!==before.motionMs){\n          retireMovementFault(true);return false;\n        }\n        saved=p;movementFault=null;fault=null;persistDraft();\n        onChange('movement-time-synced');return true;\n      }\n      // A read alone can never settle an unknown POST. Only a current\n      // server offering conditional completion of the same street step can\n      // arbitrate it with the original single-sequence CAS. Never rebase\n      // this leg, a ride, or a transaction on a later checkpoint.\n      let resumeFrom=null;\n      if(candidate.awaitingCommit&&unchanged){\n        fault='正在同步实际位置，本机行走与原回执均已保留。';\n        const clock=current.journey.clock,now=performance.now();\n        if(!automatic||current.streetContinuation!==1||before.scene!=='street'||\n           request.acceptPrefix!==true||request.seq!==p.seq||p.motionMs!==before.motionMs||\n           !Number.isFinite(p.motionMs)||clock?.protocol!=='world63-dual-phase-v1'||\n           clock.paused!==false||!Number.isFinite(clock.motionMs)||\n           clock.motionMs-p.motionMs<Math.ceil(distanceAlong(p.point,request.points)*1000/ordinarySpeed(p.scene)))return false;\n        expectRevision(current.journey.pin,pin);\n        if(candidate.continueAt==null){candidate.continueAt=now+2000;return false}\n        if(now<candidate.continueAt)return false;\n        candidate.continueAt=now+8000;\n        // A late negative from the original request cannot settle a\n        // subsequent conditional commit that might have already landed.\n        candidate.continuationSent=true;\n        resumeFrom=[...p.point,p.motionMs];\n      }\n      if(!stillCurrent())return false;\n      if((candidate.definiteRefusal||resumeFrom)&&unchanged){\n        if(!resumeFrom){\n          if(candidate.retryUsed){retireMovementFault(true);return false}\n          if(candidate.denials&&p.motionMs!==before.motionMs){retireMovementFault(true);return false}\n          if(candidate.timingRefusal){\n            const clock=current.journey?.clock;\n            const need=Math.ceil(distanceAlong(before.point,request.points)*1000/ordinarySpeed(before.scene));\n            if(p.motionMs!==before.motionMs||clock?.protocol!=='world63-dual-phase-v1'||\n               !Number.isFinite(clock.motionMs)||clock.motionMs-before.motionMs<need||clock.paused!==false){\n              candidate.pauseNextAt=performance.now()+1000;\n              return false;\n            }\n          }\n          candidate.retryUsed=true;\n          // The negative receipt no longer describes the outcome of the\n          // retry we are about to send. Publish unknown before this POST;\n          // a late committed ACK after a foreground change must be readable\n          // as our actual original endpoint, never retired as a rival.\n          candidate.awaitingCommit=true;candidate.definiteRefusal=false;\n          persistMovement(candidate);\n        }\n        let reply,q;\n        try{reply=await (resumeFrom?continueStreetStep(request,resumeFrom):exchange('pose',request));q=verified(reply)}\n        catch(e){\n          if(resumeFrom)return false;\n          if(e?.walkReceipt)watchLateWalk(candidate,e.walkReceipt);\n          if(e?.status===409&&e.moveNotCommitted===true)deferRejectedWalk(candidate);\n          return false;\n        }\n        if(!stillCurrent()){\n          if(!resumeFrom&&!reply.ok)watchLateWalk(candidate,Promise.resolve(reply));\n          return false;\n        }\n        // A refused continuation says nothing about the earlier POST.\n        if(resumeFrom&&(reply.ok!==true||q.scene!=='street'||q.seq!==before.seq+1))return false;\n        const sameScene=q.scene===before.scene&&(q.scene!=='indoor'||q.door===before.door&&q.level===before.level);\n        if(reply.ok&&sameScene&&q.seq===before.seq+1&&same(q.point,request.points.at(-1))&&!Object.hasOwn(reply,'acceptedPoints')){\n          saved=q;movementFault=null;fault=null;\n          retainedFlight=null;if(steps.length)persistDraft();else outbox.clear();\n          onChange('movement-time-synced');\n          return true;\n        }\n        // The owner may pause again between the fresh GET and this original\n        // POST. Only its exact live negative receipt permits another later\n        // explicitly checked attempt; a timeout or cold journal never does.\n        if(!reply.ok&&sameScene&&q.seq===before.seq&&same(q.point,before.point)&&q.motionMs===before.motionMs){\n          // This is another actual current negative from the original\n          // owner, not a local flag or a delayed read. Only now can the\n          // known-negative state return. Ordinary non-time retries remain\n          // used once; timed pause/too-fast may be explicitly checked later.\n          candidate.awaitingCommit=false;candidate.definiteRefusal=true;\n          if(['paused','too-fast'].includes(reply.reason)){\n            candidate.timingRefusal=true;\n            candidate.retryUsed=false;candidate.pauseNextAt=performance.now()+1000;\n          }\n          return false;\n        }\n        // A partial or rival reply is not authority for the local suffix.\n        if(q.seq!==before.seq||!sameScene||!same(q.point,before.point)){\n          const count=reply.acceptedPoints;\n          if(reply.ok&&sameScene&&q.seq===before.seq+1&&request.acceptPrefix===true&&\n             Number.isSafeInteger(count)&&count>0&&count<request.points.length&&same(request.points[count-1],q.point)){\n            const n=count-1;\n            saved=q;steps=[...request.points.slice(n+1),...steps];queuedMotionDistance=distanceAlong(q.point,steps);\n            movementFault=null;fault=null;retainedFlight=null;if(steps.length)persistDraft();else outbox.clear();\n            onChange('movement-time-synced');return true;\n          }\n          retireMovementFault();\n        }\n        return false;\n      }\n      if(result==='committed'){\n        // The original accepted checkpoint cannot rewind the later local\n        // view; its genuine remaining tail stays on the current canvas.\n        saved=p;\n      }else if(prefix){\n        const n=uniqueWalkPrefix(request.points,p.point);\n        if(n<0){retireMovementFault(true);return false}\n        steps=[...request.points.slice(n+1),...steps];saved=p;\n        queuedMotionDistance=distanceAlong(p.point,steps);\n      }else if(await restore(current,stillCurrent)===false)return false;\n      movementFault=null;fault=null;retainedFlight=null;\n      if(steps.length)persistDraft();else outbox.clear();\n      onChange('movement-time-synced');return true;\n    }catch(e){\n      if(e?.code==='owner-life-changed')retireMovementFault(true);\n      else if(!(e instanceof TypeError)&&![408,429,502,503,504].includes(e?.status))retireMovementFault(true);\n      return false;\n    }finally{locked=false}\n  }",
    "after": "  async function recoverMovementFault(stillCurrent=()=>true,automatic=false){\n    if(!canRecoverMovement()||locked||sending||!stillCurrent())return false;\n    const candidate=movementFault,before=candidate.saved,request=candidate.request;\n    let ownedFault=fault;const originalSaved=saved;\n    const ownMovementCurrent=()=>movementFault===candidate&&saved===originalSaved&&fault===ownedFault&&stillCurrent()&&!globalThis.document?.hidden;\n    if(candidate.retainOnly){retireMovementFault(true);return false;}\n    if(candidate.lateRefusal){\n      if(candidate.lateRefusal==='denied'){retireMovementFault(true);return false}\n      if(candidate.lateRefusal==='cas'&&candidate.retryUsed)deferRejectedWalk(candidate);\n      if(candidate.retryUsed&&candidate.lateRefusal==='timing'){\n        candidate.retryUsed=false;candidate.pauseNextAt=performance.now()+1000;\n      }\n      candidate.timingRefusal=candidate.lateRefusal==='timing';\n      candidate.definiteRefusal=true;candidate.awaitingCommit=false;\n      candidate.lateRefusal=null;\n    }\n    if(performance.now()<(candidate.pauseNextAt??0))return false;\n    // Manual/visibility recovery already consumes the one pending\n    // automatic check; an insufficient clock or read failure never loops.\n    if(candidate.autoTimeAt!==undefined)candidate.autoTimeUsed=true;\n    locked=true;\n    try{\n      let current;\n      try{current=await visibleWalkRead()}\n      catch(e){\n        if(candidate.awaitingCommit&&before.scene==='street'&&\n           (e instanceof SyntaxError||[409,500].includes(e?.status)))return false;\n        throw e;\n      }\n      const p=verifiedMovementRead(current);\n      if(candidate.lateRefusal||globalThis.document?.hidden||!ownMovementCurrent())return false;\n      if(candidate.definiteRefusal)expectRevision(current.journey?.pin,pin);\n      const result=movementRecovery(before,request,current);\n      if(candidate.readOnlyRefusal){\n        preserveOriginalOrdinaryEvidence(candidate);\n        // Explicit unknown-kind negative is never retried or promoted to an acceptance.\n        if(p.seq!==before.seq||p.motionMs!==before.motionMs||p.scene!==before.scene||!same(p.point,before.point)||result==='reconnect')retireMovementFault(true);\n        return false;\n      }\n      // The original single-CAS move may have committed its exact endpoint\n      // or an explicitly negotiated contiguous prefix. An unchanged real\n      // checkpoint is also safe. Another page's unrelated later position or\n      // a different scene/transport cannot inherit this movement.\n      const unchanged=p.seq===before.seq&&same(p.point,before.point);\n      const prefix=request.acceptPrefix===true&&p.seq===before.seq+1&&\n        request.points.some(point=>same(point,p.point));\n      if(saved.seq!==before.seq||!same(saved.point,before.point)||current.parkArrivalPending===true||\n         candidate.definiteRefusal&&!unchanged||result==='reconnect'||!unchanged&&!prefix&&result!=='committed'){\n        retireMovementFault(true);return false;\n      }\n      if(candidate.localDraft){\n        // An unattempted draft is local, never a negative owner receipt.\n        // The fresh verified original unchanged life and exact base permit\n        // a NEW ordinary bounded path, not a replay of an attempted POST.\n        // No direct POST here; normal advance/flush records the attempted\n        // marker atomically first and uses every existing owner check.\n        if(result==='committed'){\n          // Another same-life page may independently complete exactly\n          // this local, never-attempted endpoint while our draft is open.\n          // Adopt the real current position, not a fabricated receipt for\n          // this tab, and never submit our old draft.\n          const display=lot?lot.point:street;\n          if(!await world.ensure(...display)||!ownMovementCurrent()||!world.ready(...display))return false;\n          const index=uniqueWalkPrefix(steps,p.point);\n          if(index<0){retireMovementFault(true);return false;}\n          saved=p;steps=steps.slice(index+1);queuedMotionDistance=distanceAlong(p.point,steps);\n          movementFault=null;fault=null;draftStored=false;if(steps.length)persistDraft();else outbox.clear();\n          onChange('movement-time-synced');return true;\n        }\n        // A visibility change while reading is not a refusal. Keep the same\n        // unattempted draft for the next foreground verification.\n        if(!ownMovementCurrent())return false;\n        if(!unchanged||p.motionMs!==before.motionMs){\n          retireMovementFault(true);return false;\n        }\n        saved=p;movementFault=null;fault=null;persistDraft();\n        onChange('movement-time-synced');return true;\n      }\n      // A read alone can never settle an unknown POST. Only a current\n      // server offering conditional completion of the same street step can\n      // arbitrate it with the original single-sequence CAS. Never rebase\n      // this leg, a ride, or a transaction on a later checkpoint.\n      let resumeFrom=null;\n      if(candidate.awaitingCommit&&unchanged){\n        if(!ownMovementCurrent())return false;\n        ownedFault='正在同步实际位置，本机行走与原回执均已保留。';fault=ownedFault;\n        // Cold storage cannot prove the outcome of the prior POST; an\n        // explicit original refusal might have been lost when storage\n        // failed. A cold attempted record can only reconcile an actual\n        // owner receipt, never initiate another write from ambient clock.\n        if(candidate.coldObservation===true)return false;\n        const clock=current.journey.clock,now=performance.now();\n        if(!automatic||current.streetContinuation!==1||before.scene!=='street'||\n           request.acceptPrefix!==true||request.seq!==p.seq||p.motionMs!==before.motionMs||\n           !Number.isFinite(p.motionMs)||clock?.protocol!=='world63-dual-phase-v1'||\n           clock.paused!==false||!Number.isFinite(clock.motionMs)||\n           clock.motionMs-p.motionMs<Math.ceil(distanceAlong(p.point,request.points)*1000/ordinarySpeed(p.scene)))return false;\n        expectRevision(current.journey.pin,pin);\n        if(candidate.continueAt==null){candidate.continueAt=now+2000;return false}\n        if(now<candidate.continueAt)return false;\n        candidate.continueAt=now+8000;\n        // A late negative from the original request cannot settle a\n        // subsequent conditional commit that might have already landed.\n        candidate.continuationSent=true;\n        resumeFrom=[...p.point,p.motionMs];\n      }\n      if(!ownMovementCurrent())return false;\n      if((candidate.definiteRefusal||resumeFrom)&&unchanged){\n        if(!resumeFrom){\n          if(candidate.retryUsed){retireMovementFault(true);return false}\n          if(candidate.denials&&p.motionMs!==before.motionMs){retireMovementFault(true);return false}\n          if(candidate.timingRefusal){\n            const clock=current.journey?.clock;\n            const need=Math.ceil(distanceAlong(before.point,request.points)*1000/ordinarySpeed(before.scene));\n            if(p.motionMs!==before.motionMs||clock?.protocol!=='world63-dual-phase-v1'||\n               !Number.isFinite(clock.motionMs)||clock.motionMs-before.motionMs<need||clock.paused!==false){\n              candidate.pauseNextAt=performance.now()+1000;\n              return false;\n            }\n          }\n          candidate.retryUsed=true;\n          // The negative receipt no longer describes the outcome of the\n          // retry we are about to send. Publish unknown before this POST;\n          // a late committed ACK after a foreground change must be readable\n          // as our actual original endpoint, never retired as a rival.\n          candidate.awaitingCommit=true;candidate.definiteRefusal=false;\n          persistMovement(candidate);\n        }\n        let reply,q;\n        try{reply=await (resumeFrom?continueStreetStep(request,resumeFrom):exchange('pose',request));q=verified(reply)}\n        catch(e){\n          if(resumeFrom)return false;\n          if(e?.walkReceipt)watchLateWalk(candidate,e.walkReceipt);\n          if(e?.status===409&&e.moveNotCommitted===true)deferRejectedWalk(candidate);\n          return false;\n        }\n        if(!ownMovementCurrent()){\n          if(!resumeFrom&&!reply.ok)watchLateWalk(candidate,Promise.resolve(reply));\n          return false;\n        }\n        // A refused continuation says nothing about the earlier POST.\n        if(resumeFrom&&(reply.ok!==true||q.scene!=='street'||q.seq!==before.seq+1))return false;\n        const sameScene=q.scene===before.scene&&(q.scene!=='indoor'||q.door===before.door&&q.level===before.level);\n        if(reply.ok&&sameScene&&q.seq===before.seq+1&&same(q.point,request.points.at(-1))&&!Object.hasOwn(reply,'acceptedPoints')){\n          saved=q;movementFault=null;fault=null;\n          retainedFlight=null;if(steps.length)persistDraft();else outbox.clear();\n          onChange('movement-time-synced');\n          return true;\n        }\n        // The owner may pause again between the fresh GET and this original\n        // POST. Only its exact live negative receipt permits another later\n        // explicitly checked attempt; a timeout or cold journal never does.\n        if(!reply.ok&&sameScene&&q.seq===before.seq&&same(q.point,before.point)&&q.motionMs===before.motionMs){\n          // This is another actual current negative from the original\n          // owner, not a local flag or a delayed read. Only now can the\n          // known-negative state return. Ordinary non-time retries remain\n          // used once; timed pause/too-fast may be explicitly checked later.\n          candidate.awaitingCommit=false;candidate.definiteRefusal=true;\n          if(['paused','too-fast'].includes(reply.reason)){\n            candidate.timingRefusal=true;\n            candidate.retryUsed=false;candidate.pauseNextAt=performance.now()+1000;\n          }\n          return false;\n        }\n        // A partial or rival reply is not authority for the local suffix.\n        if(q.seq!==before.seq||!sameScene||!same(q.point,before.point)){\n          const count=reply.acceptedPoints;\n          if(reply.ok&&sameScene&&q.seq===before.seq+1&&request.acceptPrefix===true&&\n             Number.isSafeInteger(count)&&count>0&&count<request.points.length&&same(request.points[count-1],q.point)){\n            const n=count-1;\n            saved=q;steps=[...request.points.slice(n+1),...steps];queuedMotionDistance=distanceAlong(q.point,steps);\n            movementFault=null;fault=null;retainedFlight=null;if(steps.length)persistDraft();else outbox.clear();\n            onChange('movement-time-synced');return true;\n          }\n          retireMovementFault();\n        }\n        return false;\n      }\n      if(!ownMovementCurrent())return false;\n      if(result==='committed'){\n        // The original accepted checkpoint cannot rewind the later local\n        // view; its genuine remaining tail stays on the current canvas.\n        saved=p;\n      }else if(prefix){\n        const n=uniqueWalkPrefix(request.points,p.point);\n        if(n<0){retireMovementFault(true);return false}\n        steps=[...request.points.slice(n+1),...steps];saved=p;\n        queuedMotionDistance=distanceAlong(p.point,steps);\n      }else {\n        // An unchanged or ambiguous read is not an accepted walking\n        // checkpoint. Never restore it over the real local suffix.\n        return false;\n      }\n      movementFault=null;fault=null;retainedFlight=null;\n      if(steps.length)persistDraft();else outbox.clear();\n      onChange('movement-time-synced');return true;\n    }catch(e){\n      if(!ownMovementCurrent())return false;\n      if(e?.code==='owner-life-changed')retireMovementFault(true);\n      else if(temporaryMapFailure(e)||[429,500].includes(e?.status)||e?.message==='actor map window superseded')return false;\n      else if(!(e instanceof TypeError)&&![408,502,503,504].includes(e?.status))retireMovementFault(true);\n      return false;\n    }finally{locked=false}\n  }",
    "label": "ordinary read recovery retains its own fault and no unchanged read rewinds local suffix"
  },
  {
    "start": 153647,
    "end": 153720,
    "before": "const outcome=!link.pose&&prior&&prior.draft!==true&&p.seq===before.seq+1",
    "after": "const outcome=!link.pose&&prior&&prior.draft!==true&&prior.readOnlyRefusal!==true&&p.seq===before.seq+1",
    "label": "held-link cold explicit refusal cannot infer accepted original"
  },
  {
    "start": 155769,
    "end": 155882,
    "before": "movementFault={saved:before,request:prior.request,...prior.draft===true?{localDraft:true}:{awaitingCommit:true}};",
    "after": "movementFault={saved:before,request:prior.request,...prior.draft===true?{localDraft:true}:prior.readOnlyRefusal===true?{readOnlyRefusal:true}:{awaitingCommit:true,coldObservation:true}};",
    "label": "held-link cold observation has no new continuation authority"
  }
]);
export function composeR1260OrdinaryMovementEvidence(source){if(sha(source)!==pins.source)throw Error('actual original');let out='',cursor=0;for(const e of edits){if(e.start<cursor||source.slice(e.start,e.end)!==e.before)throw Error('anchor');out+=source.slice(cursor,e.start)+e.after;cursor=e.end;}out+=source.slice(cursor);if(sha(out)!==pins.candidate)throw Error('candidate');return out;}
export function composeOrdinaryMovementEvidenceOnReviewedLeaf(source){let out=source;for(const e of edits){if(out.split(e.before).length!==2)throw Error('independent anchor '+e.label);out=out.replace(e.before,()=>e.after)}let inv=out;for(const e of edits.slice().reverse()){if(inv.split(e.after).length!==2)throw Error('inverse '+e.label);inv=inv.replace(e.after,()=>e.before)}if(inv!==source)throw Error('combined inverse');return out;}
// Independently compose the actual live gzip entry, preserving every other
// compressed slot byte. A future combined release recomputes shared tags.
import {gunzipSync,gzipSync} from 'node:zlib';
const rawGameSHA='8d21bc55d8717b7514c4202f2e4bfbaf771ae2ee0ac0a5bc25fe0021f6f5b6c7',rawCitySHA='acf96f511108d7930749ecdf7174daaee00ee0c14e60213e3665917e0109e156';
function packedSlot(entry,name){const p=JSON.stringify('/'+name)+':"',a=entry.indexOf(p);if(a<0||entry.lastIndexOf(p)!==a)throw Error('slot '+name);const start=a+p.length,end=entry.indexOf('"',start),before=entry.slice(start,end);return {start,end,before,raw:gunzipSync(Buffer.from(before,'base64')).toString('utf8')}}
function replaceCache(text,pattern,n,tag){let count=0;const result=text.replace(pattern,(_,a,b='')=>{count++;return a+'-ordinary-evidence-'+tag+b});if(count!==n)throw Error('cache count '+count);return result}
export function composeR1260OrdinaryMovementEvidenceEntry(entry){
 if(sha(entry)!==pins.actualEntry)throw Error('actual entry');
 const a=packedSlot(entry,'city2d-rebuild-session.js'),b=packedSlot(entry,'city2d-rebuild-game.js'),c=packedSlot(entry,'city2d.js');
 if(sha(b.raw)!==rawGameSHA||sha(c.raw)!==rawCitySHA)throw Error('actual cache parents');
 const session=composeR1260OrdinaryMovementEvidence(a.raw);
 const game=replaceCache(b.raw,/(\.\/city2d-rebuild-session\.js\?v=[^'"&]+)(?=['"])/g,1,sha(session).slice(0,12));
 const city=replaceCache(c.raw,/(\.\/city2d-rebuild-game\.js\?v=[^'"&]+)(&retry=1)?(?=['"])/g,2,sha(game).slice(0,12));
 const rows=[[a,session],[b,game],[c,city]].map(([q,v])=>({...q,replacement:gzipSync(Buffer.from(v),{level:9,mtime:0}).toString('base64')})).sort((x,y)=>y.start-x.start);
 let next=entry;for(const q of rows)next=next.slice(0,q.start)+q.replacement+next.slice(q.end);let back=next;for(const q of rows.slice().reverse())back=back.slice(0,q.start)+q.before+back.slice(q.start+q.replacement.length);if(back!==entry)throw Error('packed inverse');
 const nodes={session,game,city};for(const [n,v]of Object.entries(nodes)){const key=n==='city'?'city2d.js':'city2d-rebuild-'+n+'.js';if(packedSlot(next,key).raw!==v)throw Error('packed leaf '+n)}
 return {entry:next,...nodes,sha:sha(next),inverseExact:true,cacheEdges:[1,2]};
}

