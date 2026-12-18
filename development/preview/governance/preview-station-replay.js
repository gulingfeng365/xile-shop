import {createStationView} from '/referendum-count.js?v=1';
// Verified isolated CI evidence from run 49185624073; replay timings are
// shortened for browsing. No request reaches any vote or player database.
const reports=[{"id":"north-station","abstain":37107,"blank":0,"cast":57893,"invalid":0,"no":29091,"noShareBp":5025,"registered":95000,"turnoutBp":6094,"valid":57893,"yes":28802,"yesShareBp":4975},{"id":"south-station","abstain":37798,"blank":0,"cast":57202,"invalid":0,"no":28543,"noShareBp":4990,"registered":95000,"turnoutBp":6021,"valid":57202,"yes":28659,"yesShareBp":5010}];
const id='qa-station-replay';
const started=performance.now();
createStationView({id,scope:'test',load:async()=>{
 const elapsed=performance.now()-started;
 const phase=elapsed<800?'open':elapsed<2000?'counting':elapsed<3600?'counting':'certified';
 const completed=elapsed<800?null:elapsed<2000?0:elapsed<3600?1:3;
 return {id,source:'test',available:true,phase,certificationVerified:phase==='certified',
  refreshAfterMs:350,stations:{total:3,completed,results:reports.slice(0,completed===3?2:completed===1?1:0)}};
}});
