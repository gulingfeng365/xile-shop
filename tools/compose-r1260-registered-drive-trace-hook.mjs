// Actual original R1260 leaf-only staged hook. The host remains literal null; no runtime activation.
import{createHash}from'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const plans=Object.freeze({
  "city2d": {
    "source": "acf96f511108d7930749ecdf7174daaee00ee0c14e60213e3665917e0109e156",
    "candidate": "5a51670244a00ea6cf46b4484259839cfc7f36f1468c70cfb7a142609e02a8b6",
    "edits": [
      {
        "start": 423561,
        "end": 423628,
        "before": "  last=t;\n  rememberStreetView(previousStreetMovement&&!wasMoving);",
        "after": "  observeRegisteredDrivePhysicsFrame(t);\n  last=t;\n  rememberStreetView(previousStreetMovement&&!wasMoving);",
        "label": "capture after actual physical frame"
      },
      {
        "start": 528696,
        "end": 528783,
        "before": "let registeredParkAwaiting=null,registeredExternalRelease=null,registeredDriveGap=null;",
        "after": "let registeredParkAwaiting=null,registeredExternalRelease=null,registeredDriveGap=null;\n// Future original raw-v2 path authority and dynamic owner are not mounted.\n// No public setter or client flag may turn this on; current R1260 sends no field.\nlet registeredDriveTraceHooks=null;\nfunction observeRegisteredDrivePhysicsFrame(t){\n const hooks=registeredDriveTraceHooks;if(!hooks||!Number.isFinite(t)||!rebuilt||!mapEntryPainted||!car||roadTrip||cab||cycleRide||trainRide||streetTramRide||silverRide||coastRide||bridgeRide||\n    registeredExternalRelease||registeredDepartureAwaitingCurrent()||registeredParkAwaitingCurrent()||registeredParkingPending||waterCommandPending||currentWetVehicle()||\n    rebuilt.session.scene()!=='street'||reviewedScopeDenied||!reviewedMapIdentityReady())return;\n const scope=rebuilt.session.scope,q=verifiedOrdinaryDrive(society?.tradeSnapshot(),scope,i=>society.canDrive(i));\n if(!q||q.title.key!==drivingRegistered||registeredParkingReady!==drivingRegistered||scope!==society?.visualReturnScope()||\n    !rebuilt.session.pin?.manifestDigest)return;\n // Actual end of this physical animation frame, real monotonic rAF time.\n // Never invent subframe time or record rejected movement/owner reads.\n hooks.observe({scope,cid:q.cid,generation:q.generation,revision:q.revision,geometryPin:rebuilt.session.pin.manifestDigest,titleKey:q.title.key},{x,y,angle:bodyYaw},t);\n}",
        "label": "literal disabled host hook, actual same-owner frame only"
      },
      {
        "start": 896186,
        "end": 896295,
        "before": " ()=>car&&!reverse&&!roadTrip&&!parking&&drivingCannonId()?combatParkedVehicles.get(drivingCannonId()):null);",
        "after": " ()=>car&&!reverse&&!roadTrip&&!parking&&drivingCannonId()?combatParkedVehicles.get(drivingCannonId()):null,\n ()=>registeredDriveTraceHooks);",
        "label": "private optional transport hook, current literal null"
      }
    ]
  },
  "online": {
    "source": "c824c7fcd3946997b5424687713b3acb1aee2dab9e010d27f8018ebc3cb0cabd",
    "candidate": "199477147730a6772a2057475201186c4b8c8da6565835ebc6066d9893088e37",
    "edits": [
      {
        "start": 3493,
        "end": 3638,
        "before": "export function neighborhood(position,enabled,onSocial,onTraffic,observeCrop,currentScope=()=>null,reverseMoving=()=>false,gunPlatform=()=>null){",
        "after": "export function neighborhood(position,enabled,onSocial,onTraffic,observeCrop,currentScope=()=>null,reverseMoving=()=>false,gunPlatform=()=>null,registeredDriveTrace=()=>null){",
        "label": "optional private original hook, no current caller enabled"
      },
      {
        "start": 7733,
        "end": 7821,
        "before": "  pending=true;\n  const ticket=sequence;\n  try{\n   const response=await request(sample);",
        "after": "  pending=true;\n  const ticket=sequence;\n  try{\n   let trace=null,observed=null;\n   // An optional private adapter cannot stall the original heartbeat.\n   try{trace=sample.vehicle&&sample.parkingDriving===true?registeredDriveTrace():null;observed=trace?.issue?.(sample,scope)}catch{trace=observed=null;}\n   const wire=observed&&Number.isSafeInteger(observed.frameSeq)&&observed.frameSeq>0?{...sample,registeredDriveFrameSeq:observed.frameSeq}:sample;\n   const response=await request(wire);",
        "label": "only future genuine request-local frame sequence, current sample unchanged"
      },
      {
        "start": 8364,
        "end": 8536,
        "before": "   if(ticket!==sequence||document.hidden||currentScope()!==scope){observePeerContext();clearFresh();diagnostic('stale');return false;}\n   if(position().room===sample.room){",
        "after": "   if(ticket!==sequence||document.hidden||currentScope()!==scope){observePeerContext();clearFresh();diagnostic('stale');return false;}\n   if(observed&&result.registeredDriveAnchor)try{trace?.accept?.(observed,result.registeredDriveAnchor,scope)}catch{}\n   if(position().room===sample.room){",
        "label": "accept only current request original private response, no simulated receipt"
      }
    ]
  }
});
export function composeR1260RegisteredDriveTraceHook(key,source){const plan=plans[key];if(!plan||sha(source)!==plan.source)throw Error('original source');let out='',c=0;for(const e of plan.edits){if(e.start<c||source.slice(e.start,e.end)!==e.before)throw Error('original span');out+=source.slice(c,e.start)+e.after;c=e.end;}out+=source.slice(c);if(sha(out)!==plan.candidate)throw Error('candidate');return out;}
