// Compose genuine model wage stage, food/clearing stage and its compressed
// private state BEFORE one phase-bound economic compact archive CAS.
import {privateEconomicReceiptAuthority,combinedFoodStageAuthority} from '../current-economic-events/events.mjs';
import {createOpeningFoodPool,createFoodAccountStage,currentFoodPoolAuthority} from './food-pool.mjs';
import {packCombinedFoodCheckpoint,restoreCombinedFoodCheckpoint,foodCheckpointAuthority} from './food-checkpoint.mjs';
export const combinedModelFoodBindingAuthority=Symbol('same isolated combined economic model owner');
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),check=(x,t)=>{if(!x)throw Error(t)};
export function createCombinedModelFoodBinding(authority){
 check(authority===combinedModelFoodBindingAuthority,'private model food binding');
 async function prepare({district,owner,receipt:r,checkpoint,previousFood}={}){
  const v=district?.verifiedOpening,book=district?.book,wage=district?.wage,quote=district?.quote,closePayroll=district?.closePayroll;
  check(v?.verified===true&&book&&typeof wage==='function'&&typeof quote==='function'&&typeof closePayroll==='function'&&typeof owner?.privateReceiptProof==='function'&&typeof owner?.combineFoodStage==='function'&&r?.modelOnly===true&&r.formalWrites===0&&r.authorizesPay===false&&!r.foodStageCombined&&r.marketSourceHash===null,'private combined district stage');
  const proof=owner.privateReceiptProof(privateEconomicReceiptAuthority);
  let old=null;
  if(previousFood){
   check(previousFood.head?.modelOnly===true&&previousFood.head.formalWrites===0&&previousFood.head.through===r.from&&previousFood.head.foodDigest===previousFood.record?.foodDigest&&previousFood.head.stateDigest===previousFood.record.combinedModelHead&&previousFood.head.foodBlobSha===previousFood.record.sha,'previous combined model food head');
   old=await restoreCombinedFoodCheckpoint({record:previousFood.record,compressed:previousFood.bytes,expectedOpeningSha:v.openingSha,expectedCombinedModelHead:previousFood.head.stateDigest},foodCheckpointAuthority);
  }else check(r.from===v.header.anchor[3]&&!r.foodModelDigest,'food starts only from exact opening or recovered food state');
  let verifyStage=async()=>false,committedHead=null;
  const verifyCombinedCommit=async({foodDigest,economicCombinedHead,accountStageDigest,restore})=>{
   if(restore)return !!previousFood&&foodDigest===previousFood.head.foodDigest&&economicCombinedHead===previousFood.head.stateDigest;
   return !!committedHead&&committedHead.modelOnly===true&&committedHead.formalWrites===0&&committedHead.foodDigest===foodDigest&&committedHead.stateDigest===economicCombinedHead&&committedHead.foodAccountStageDigest===accountStageDigest;
  };
  const pool=await createOpeningFoodPool({verifiedOpening:v,book,wage,quote,closePayroll,checkpoint:old,verifyAccountStage:(args)=>verifyStage(args),verifyCombinedCommit},currentFoodPoolAuthority);
  check(pool.inspect().through===r.from&&pool.inspect().sequence===r.sequence-1,'same economic and food elapsed cursors required');
  const stage=await createFoodAccountStage({checkpoint,receipt:r,verifiedOpening:v,parentFoodDigest:pool.inspect().digest},currentFoodPoolAuthority);verifyStage=stage.verifyAccountStage;
  const food=await pool.apply({expectedSequence:r.sequence-1,through:r.through,proof,accounts:stage.accounts});
  check(food.ok===true&&food.stageOnly===true&&food.formalWrites===0,'combined food stage failed');
  const {privateStage,...foodReceipt}=food;
  const combined=await owner.combineFoodStage({foodReceipt,privateStage},combinedFoodStageAuthority),combinedCheckpoint=await owner.exportPrivateCheckpoint();
  check(combined.foodStageCombined===true&&combined.foodModelDigest===foodReceipt.digest&&combinedCheckpoint.stateDigest===combined.digest&&combined.actualWages===null&&combined.actualPurchases===null&&combined.actualRent===null,'combined model account checkpoint');
  const packed=await packCombinedFoodCheckpoint({prepared:pool.exportPreparedState(),combinedModelHead:combined.digest},foodCheckpointAuthority),{bytes:foodBytes,...foodRecord}=packed;
  check(foodRecord.foodDigest===combined.foodModelDigest&&foodRecord.combinedModelHead===combinedCheckpoint.stateDigest&&H(foodRecord.sha),'combined food frame binding');
  async function complete(head){
   check(head?.stateDigest===combined.digest&&head.foodDigest===foodRecord.foodDigest&&head.foodBlobSha===foodRecord.sha&&head.foodAccountStageDigest===foodRecord.accountStageDigest&&head.modelOnly===true&&head.formalWrites===0,'authoritative combined head proof');
   committedHead=head;const x=await pool.commit({foodDigest:foodRecord.foodDigest,accountStageDigest:foodRecord.accountStageDigest,economicCombinedHead:combined.digest});
   check(x.combinedModelCommitVerified===true,'combined food finalize');return {modelOnly:true,formalWrites:0,foodDigest:x.digest};
  }
  return {receipt:combined,checkpoint:combinedCheckpoint,foodRecord,foodBytes,complete};
 }
 return Object.freeze({prepare});
}
