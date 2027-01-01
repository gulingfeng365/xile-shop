// Private source-only review candidate. No D1 handle, route, provider,
// position/identity ledger, lease issuance, or writer is executed here.
import {createHash} from 'node:crypto';
export const originalNativeOwnerPins=Object.freeze({
 worker:'d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b',
 mapRuntime:'bfe1c8b48906de58c6fb66ba8af9b4d4e0bc6a7b6fe08406b57113b202609562'
});
export const nativeManifest='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27';
export const nativeOrdinarySourceOwner='native-ordinary-ground-v1';
const meta='world63_region_native_journey_revision_v1';
const schemaPins=Object.freeze({
  "world63_family_npc_no_second_foot_v1": "9d54eaa17e1a580f2f241bd03a61ee484a916fc071216aed554a6aa154cad29e",
  "world63_formal_motion_apply": "d8d4afd1c66c9cc03d343eda92f709160ef3e2508d7a6a3ce2e6bbe821337500",
  "world63_formal_motion_head_insert_guard": "5b41cdca5d19c2866995682049c48880e6282eaa77492f71aa249faafb6ef8cd",
  "world63_formal_motion_head_no_delete": "02bf93ec1480a29319ec8c679637ae5fa3609d489db78ee5632767408186c0c2",
  "world63_formal_motion_head_update_guard": "07e5d46a4217234bda832d18ab431962605ce0bd00847981d021a6d8aa696d2e",
  "world63_formal_motion_receipt_no_delete": "fae12847044a4296445e32f2ac8e114764240705f54c16fa54452b5ae61dca7c",
  "world63_formal_motion_receipt_no_update": "2bed8e83691197f55f1aa2cf35a1530e1296f3c1ec65bc23637253035f7a62b9",
  "world63_formal_motion_static_fence_v1": "8f4bc938b2dd3a6e4d83c1c09d441b1b898ea880fd0197a6e47f7e5f523cee87",
  "world63_npc_static_reverify_guard_v1": "0d0f048203c19bfcdf3bf6e82582bca27eeb2072de5235a425e4a241a3993f11",
  "world63_region_frame_apply_v1": "f4a2090785e4e0d94b5edba182d3963e02c7104d49184358572db14484c93636",
  "world63_region_frame_event_no_delete_v1": "11a81a13d44e6d3f8417d5609b851297484a6efaab5dea76c738a7221d817741",
  "world63_region_frame_event_no_update_v1": "50faf1fb86685933f0d185a2e687aac3a19ecbe1c878e88fe77e17f3579fa04e",
  "world63_region_lease_cell_no_delete_v1": "0e79fb040814e65d96c643a87c1921617dc1b3d77f376d9366b1f27c9952f923",
  "world63_region_lease_cell_no_update_v1": "6bc200b39e9267caf86b59dfcc563a7a4d2e13ac4a92356bbc79aa5be64c7c77",
  "world63_region_lease_insert_apply_v1": "f24e90af005bf0317fcda42b4f6c78c23fbdb65fcccc61db6f3c0dacf463b109",
  "world63_region_lease_intent_no_delete_v1": "64516384f01356e95d5cfc352b41ce1f3987b8c2fbb90781520dfcd9575615bc",
  "world63_region_lease_intent_no_update_v1": "04ddfe3eea6658ba30c63c77da7b293aa1b5cba8227cd3063e24f440f17c631d",
  "world63_region_lease_no_delete_v1": "11ad7be529fc56871df42e01abff3536cae38598a573e8bf9a996d8f5c94588b",
  "world63_region_lease_no_update_v1": "af808c1b1fb57556690cdcb6e579488904e1a7c1dad0fdba6689f56b128fcde3",
  "world63_region_lease_outcome_apply_v1": "c2e34a152982dd252f70df468d46ffda2ed0656d6f2945af6a18aa400218d6b2",
  "world63_region_lease_outcome_no_delete_v1": "b31f55a0f4b009eac54184c98c70515243672e3dfaa7da69d8baceffea820d60",
  "world63_region_lease_outcome_no_update_v1": "919648625c29d044be8042c8f9e314746615fcf54d630ab1b3d93d0ee6f4d030",
  "world63_region_frame_head_insert_guard_v1": "76c2463b081e138b6245be90470ade83d14f0a9e7326edaf7a7899e7c4b0f74c",
  "world63_region_frame_head_no_delete_v1": "eb2e404ae36f245636e4f6133ac8cbc2ccede51f1d26e875b3478e55493869b4",
  "world63_region_source_watermark_invalidate_insert_v1": "a6acf63288dd0939b18bd5646ef11887498151d4409e6fbfd2dd6aca8f2c9e5b",
  "world63_region_source_watermark_invalidate_update_v1": "e381c4d1b74ff5cb184aefb94e5d55005ed018b795e1e5d4a2e0c2ebe0a67d53",
  "world63_region_source_watermark_no_delete_v1": "6d51d2d7a82daaf2d117ce298d136a5a31c46c9cb9f8ce021b41ac4e00c414c8",
  "society_guard": "c418e94961a45f0c3f32374cefbe582ca7101c76ce42e36ddaea8d5b445cbe8d",
  "society_post": "8a987190ce57d61fd17876fc8132c1f1456be2eb11df7a84181b8610d8af3c53",
  society_world:'807a958860473bb0bc648b3024c1597d5989036f40090c0f0cd24e5026e8a43b',
  society_receipts:'1e57d1fcb29f39a838795fbb1a0ebe19810e7566dbd930355b3813092f82d01b',
  world63_formal_motion_heads:'9ca69f8f70763d128017cbe199f3d9a4668630d814de0319cfc8ad014f38de13',
  "world63_formal_motion_guard": "0cf29462c855a29ec5d59a8ff143a879490d2d3187810272e148b3981c925b1b",
  "world63_formal_motion_receipts": "b521bad226db2427aa3b0a7036456d714fdf165b77c9f29f841196b7306779d0",
  "world63_map_journeys_v1": "b69111f7bacf1d419d2debb33d218ddd42e2228d6507555a877b32b78bc40bb2",
  "world63_region_existing_motion_fence_v1": "be8db523bc1397b6d33605382784d310e03829f5db225aee512c04dfa676acd4",
  "world63_region_existing_motion_invalidates_v1": "226462058601114a4a6c2274dbd5375a48167c8bd639cfe5906c17cc7b3d7aea",
  "world63_region_frame_event_v1": "bc4ef3d9325f9b5022ae5b3333a332a81e35e7e785e2e7e145240bad49ace448",
  "world63_region_frame_head_update_guard_v1": "79afdfe9316ad0988f58c535ade35ae581d5de15b057e64014bc735f6d6eab72",
  "world63_region_frame_head_v1": "ac4d8eb20efb217d0e1c03a85f025f4cf65e622061fbd7306ee9448988b23094",
  "world63_region_frame_insert_guard_v1": "66f436d7653bc9e317062e258ddbd2926e18741ab13c502710febef7c3d7bf32",
  "world63_region_lease_cell_v1": "4bdf9c5bd7722c2486aca2d3599026be359c3d869c92204dfcbff8fd0170cdf8",
  "world63_region_lease_insert_guard_v1": "16586187eb05329f979f0ba8a372e9a0b7de08b78bd88f03c1dfebb480ca1d05",
  "world63_region_lease_intent_guard_v1": "3b274bef04beaac604957b58a04c6633b9a1e85fcae3eec06a6035d9dd4cac82",
  "world63_region_lease_intent_v1": "7846569f45d1f2dc27974ce96392c0cb8a96f52fee0a3aa7dad45020d7c9ba0b",
  "world63_region_lease_outcome_guard_v1": "1f60619a2a63e6915da865c2ad8c6a28de5f78a1ea8e39cbecd8fd6dec59eaa3",
  "world63_region_lease_outcome_v1": "91d8c10a44a54b98deea88faebc0050da21341f9686405d7c1d9ff562ef2b680",
  "world63_region_lease_v1": "b9e6de365fe8faf48f36791fa355b4bcaee5acd816e544c978b27987dfb53cac",
  "world63_region_source_watermark_insert_guard_v1": "d37b4a70b585cab8d45eaa624b2f03759405ffa04b07006c28656a5ea9a1ad17",
  "world63_region_source_watermark_update_guard_v1": "643e6fe8136990fe912c1272209080eede4345868d2e1c769a53822d6f8ae49f",
  "world63_region_source_watermark_v1": "79a5a40ee138fd0d88843a594925834f0bf2bdaa918122ebb92236b1cb64cde6"
});
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
const exactEpoch=(id,at)=>`EXISTS(SELECT 1 FROM (
 SELECT request_id,world_ms,version FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0
 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1
 ) ep WHERE ep.request_id=${id} AND ep.world_ms=${at}
 AND ((ep.request_id='national-initial-world.formal.v1' AND ep.version=1) OR (ep.request_id='national-initial-world.formal.v2' AND ep.version=2)))`;
const nativePrefix='native-ordinary-generation:';
const gen=(receiptId)=>`EXISTS(SELECT 1 FROM ${meta} m WHERE m.singleton=1 AND m.unavailable=0
 AND typeof(${receiptId})='text'
 AND substr(${receiptId},1,length('${nativePrefix}'||m.revision||':'))='${nativePrefix}'||m.revision||':'
 AND length(${receiptId})=length('${nativePrefix}'||m.revision||':')+64
 AND substr(${receiptId},-64) NOT GLOB '*[^0-9a-f]*')`;
 // Format only: the existing private source owner must supply and verify
 // an original immutable complete-source receipt digest. Never certifies it.
export function nativeGenerationBoundReceiptId(revision,originalReceiptDigest){
 return Number.isSafeInteger(revision)&&revision>0&&revision<9007199254740991&&typeof originalReceiptDigest==='string'&&/^[0-9a-f]{64}$/.test(originalReceiptDigest)?nativePrefix+revision+':'+originalReceiptDigest:null;
}
const sourceKey=`'ordinary-street'`, owner=`'${nativeOrdinarySourceOwner}'`, manifest=`'${nativeManifest}'`;
const nativeFrame=(f)=>`EXISTS(SELECT 1 FROM json_each(${f}.frame_json,'$.sources') q WHERE json_extract(q.value,'$.category')=${sourceKey} AND json_extract(q.value,'$.sourceOwner')=${owner})`;
const sourceEntry=(f)=>`EXISTS(SELECT 1 FROM json_each(${f}.frame_json,'$.sources') q
 WHERE json_extract(q.value,'$.category')=${sourceKey} AND json_extract(q.value,'$.sourceOwner')=${owner}
 AND json_extract(q.value,'$.complete') IS 1
 AND typeof(json_extract(q.value,'$.sourceRevision'))='integer' AND json_extract(q.value,'$.sourceRevision')>=1
 AND ${gen("json_extract(q.value,'$.receiptId')")})`;
// Keep the original watermark/lease semantics unchanged. New modern frames
// additionally bind the exact native journey generation in a source owner's receipt ID, without conflating it with per-cell monotonic sourceRevision. This is ONE
// constituent fence, not a statement that any body category is complete.
const frameFor=(epochId,epochAt,key,rev,hash)=>`EXISTS(SELECT 1 FROM world63_region_frame_event_v1 f
 WHERE f.epoch_id=${epochId} AND f.epoch_at=${epochAt} AND f.cell_key=${key}
 AND f.revision=${rev} AND f.frame_hash=${hash} AND f.topology_hash=${manifest}
 AND ${sourceEntry('f')})`;
// Classification is independent of current generation: a stale new frame
// still belongs to the new writer. Old regional producers at the same map
// and original direct/static/family motion never acquire this extra scope.
const nativeLease=l=>`EXISTS(SELECT 1 FROM json_each(${l}.refs_json) j JOIN world63_region_frame_event_v1 f
 ON f.epoch_id=${l}.epoch_id AND f.epoch_at=${l}.epoch_at AND f.cell_key=json_extract(j.value,'$[0]') AND f.revision=json_extract(j.value,'$[1]') AND f.frame_hash=json_extract(j.value,'$[2]') WHERE ${nativeFrame('f')})`;
const allRefs=l=>`json_type(${l}.refs_json)='array' AND json_array_length(${l}.refs_json) BETWEEN 1 AND 9
 AND NOT EXISTS(SELECT 1 FROM json_each(${l}.refs_json) j WHERE NOT ${frameFor(l+'.epoch_id',l+'.epoch_at',"json_extract(j.value,'$[0]')","json_extract(j.value,'$[1]')","json_extract(j.value,'$[2]')")})`;
const currentLease=l=>`${exactEpoch(l+'.epoch_id',l+'.epoch_at')} AND ${allRefs(l)}
 AND (SELECT count(*) FROM world63_region_lease_cell_v1 c WHERE c.lease_id=${l}.lease_id)=json_array_length(${l}.refs_json)
 AND NOT EXISTS(SELECT 1 FROM world63_region_lease_cell_v1 c WHERE c.lease_id=${l}.lease_id AND (c.epoch_id IS NOT ${l}.epoch_id OR c.epoch_at IS NOT ${l}.epoch_at OR NOT EXISTS(SELECT 1 FROM json_each(${l}.refs_json) q WHERE json_extract(q.value,'$[0]') IS c.cell_key AND json_extract(q.value,'$[1]') IS c.revision AND json_extract(q.value,'$[2]') IS c.frame_hash)))
 AND NOT EXISTS(SELECT 1 FROM world63_region_lease_cell_v1 c WHERE c.lease_id=${l}.lease_id AND NOT EXISTS(
 SELECT 1 FROM world63_region_frame_head_v1 h WHERE h.epoch_id=c.epoch_id AND h.epoch_at=c.epoch_at AND h.cell_key=c.cell_key
 AND h.revision=c.revision AND h.frame_hash=c.frame_hash AND h.valid=1))`;
const currentOrdinary=(f)=>`EXISTS(SELECT 1 FROM json_each(${f}.frame_json,'$.sources') q JOIN world63_region_source_watermark_v1 w
 ON w.epoch_id=${f}.epoch_id AND w.epoch_at=${f}.epoch_at AND w.cell_key=${f}.cell_key AND w.category=${sourceKey}
 WHERE json_extract(q.value,'$.category')=${sourceKey} AND w.source_owner=${owner} AND w.valid=1
 AND w.source_revision=json_extract(q.value,'$.sourceRevision') AND w.receipt_id=json_extract(q.value,'$.receiptId')
 AND w.source_digest=json_extract(q.value,'$.sourceDigest') AND ${gen('w.receipt_id')})`;
const currentAll=l=>`${currentLease(l)} AND NOT EXISTS(SELECT 1 FROM world63_region_lease_cell_v1 c
 JOIN world63_region_frame_event_v1 f USING(epoch_id,epoch_at,cell_key,revision)
 WHERE c.lease_id=${l}.lease_id AND NOT ${currentOrdinary('f')})`;
const update=`UPDATE ${meta} SET unavailable=CASE WHEN revision>=9007199254740990 THEN 1 ELSE unavailable END,
 revision=CASE WHEN revision<9007199254740991 THEN revision+1 ELSE revision END WHERE singleton=1;`;
const abort=(label,condition)=>`SELECT RAISE(ABORT,'${label}') WHERE ${condition};`;
const trigger=(name,timing,table,when,body)=>({name,sql:`CREATE TRIGGER ${name} ${timing} ON ${table}${when?' WHEN '+when:''} BEGIN
 ${body}
END`});
const writers=[
 trigger('world63_region_native_journey_revision_i_v1','AFTER INSERT','world63_map_journeys_v1','',update),
 trigger('world63_region_native_journey_revision_u_v1','AFTER UPDATE','world63_map_journeys_v1','OLD.scope IS NOT NEW.scope OR OLD.revision IS NOT NEW.revision OR OLD.seq IS NOT NEW.seq OR OLD.state_json IS NOT NEW.state_json',update),
 trigger('world63_region_native_journey_revision_d_v1','AFTER DELETE','world63_map_journeys_v1','',update)
];
const watermarkWhen=`NEW.category=${sourceKey} AND NEW.source_owner=${owner} AND NEW.valid=1`;
const watermarkGuard=abort('native ordinary snapshot generation changed',`NEW.topology_hash IS NOT ${manifest} OR NOT ${exactEpoch('NEW.epoch_id','NEW.epoch_at')} OR NOT ${gen('NEW.receipt_id')}`);
// Existing original UPSERT remains valid. Mirror its original update
// monotonicity on the colliding row; an INSERT OR REPLACE cannot switch
// the original category owner or regress a native watermark. Old-to-old
// writes do not acquire any new predicate.
const watermarkScope=w=>`${w}.category=${sourceKey} AND ${w}.source_owner=${owner}`;
const watermarkConflict=abort('native watermark collision',`EXISTS(SELECT 1 FROM world63_region_source_watermark_v1 prior WHERE prior.epoch_id=NEW.epoch_id AND prior.epoch_at=NEW.epoch_at AND prior.cell_key=NEW.cell_key AND prior.category=NEW.category
 AND (${watermarkScope('prior')} OR ${watermarkScope('NEW')})
 AND (NEW.source_owner IS NOT prior.source_owner OR NEW.source_revision<prior.source_revision OR (NEW.valid=1 AND NEW.source_revision<=prior.source_revision)
 OR NEW.world_version<prior.world_version OR NEW.world_ms<prior.world_ms OR NEW.clock_revision<prior.clock_revision OR NEW.through_real_ms<prior.through_real_ms OR (NEW.clock_revision=prior.clock_revision AND NEW.motion_ms<prior.motion_ms)))`);
const frameCollision=`EXISTS(SELECT 1 FROM world63_region_frame_event_v1 prior WHERE ((prior.epoch_id=NEW.epoch_id AND prior.epoch_at=NEW.epoch_at AND prior.cell_key=NEW.cell_key AND prior.revision=NEW.revision) OR prior.frame_hash=NEW.frame_hash) AND (${nativeFrame('prior')} OR ${nativeFrame('NEW')}))`;
const frames=trigger('world63_region_native_journey_frame_v1','BEFORE INSERT','world63_region_frame_event_v1','',abort('native regional frame collision',frameCollision)+'\n '+abort('native ordinary snapshot generation changed',`${nativeFrame('NEW')} AND (NEW.topology_hash IS NOT ${manifest} OR NOT ${exactEpoch('NEW.epoch_id','NEW.epoch_at')} OR NOT ${sourceEntry('NEW')} OR NOT ${currentOrdinary('NEW')})`));
const lease=trigger('world63_region_native_journey_lease_v1','BEFORE INSERT','world63_region_lease_v1','',abort('native regional lease collision',`EXISTS(SELECT 1 FROM world63_region_lease_v1 prior WHERE (prior.lease_id=NEW.lease_id OR prior.fence=NEW.fence) AND (${nativeLease('prior')} OR ${nativeLease('NEW')}))`)+'\n '+abort('native ordinary lease snapshot changed',`${nativeLease('NEW')} AND (json_extract(NEW.claim_json,'$.topologyHash') IS NOT ${manifest} OR NOT ${exactEpoch('NEW.epoch_id','NEW.epoch_at')} OR NOT (${allRefs('NEW')}))`));
const nativeLeaseId=id=>`EXISTS(SELECT 1 FROM world63_region_lease_v1 l WHERE l.lease_id=${id} AND ${nativeLease('l')})`;
const intent=trigger('world63_region_native_journey_intent_v1','BEFORE INSERT','world63_region_lease_intent_v1','',
 abort('native regional intent collision',`EXISTS(SELECT 1 FROM world63_region_lease_intent_v1 prior WHERE (prior.lease_id=NEW.lease_id OR (prior.request_id=NEW.request_id AND prior.payload_hash=NEW.payload_hash)) AND (${nativeLeaseId('prior.lease_id')} OR ${nativeLeaseId('NEW.lease_id')}))`)+'\n '+abort('native ordinary intent snapshot changed',`${nativeLeaseId('NEW.lease_id')} AND NOT EXISTS(SELECT 1 FROM world63_region_lease_v1 l WHERE l.lease_id=NEW.lease_id AND ${currentAll('l')})`));
const nativeMotion=r=>`EXISTS(SELECT 1 FROM world63_region_lease_intent_v1 i JOIN world63_region_lease_v1 l USING(lease_id) WHERE ${r}.subject_kind='generated-npc' AND i.request_id=${r}.request_id AND l.epoch_id=${r}.epoch_id AND l.epoch_at=${r}.epoch_at AND json_extract(l.claim_json,'$.subjectKey') IS ${r}.subject_key AND ${nativeLease('l')})`;
// The original guard and receipt remain in charge. This extra final check
// rejects a stale *new NPC* action, never a player journey save. Match the
// same original exact intent fields and a still-live, unstale frame lease.
const fields={subjectKind:'subject_kind',subjectKey:'subject_key',cid:'cid',generation:'generation',expectedSeq:'expected_seq',x0:'x0',y0:'y0',x:'x',y:'y',worldMs:'world_ms',worldVersion:'world_version',realMs:'real_ms',topologyHash:'topology_hash',kind:'kind',sourceReceipt:'source_receipt'};
const intentEq=Object.entries(fields).map(([a,b])=>`json_extract(i.receipt_json,'$.${a}') IS NEW.${b}`).join(' AND ');
const receipt=trigger('world63_region_native_journey_receipt_v1','BEFORE INSERT','world63_formal_motion_receipts','',abort('native regional receipt collision',`EXISTS(SELECT 1 FROM world63_formal_motion_receipts prior WHERE prior.epoch_id=NEW.epoch_id AND prior.epoch_at=NEW.epoch_at AND prior.subject_kind=NEW.subject_kind AND prior.subject_key=NEW.subject_key AND prior.request_id=NEW.request_id AND (${nativeMotion('prior')} OR ${nativeMotion('NEW')}))`)+'\n '+
 abort('native ordinary commit snapshot changed',`${nativeMotion('NEW')} AND (NEW.kind NOT IN ('walk','hold') OR NOT EXISTS(SELECT 1 FROM world63_region_lease_v1 l
 JOIN world63_region_lease_intent_v1 i USING(lease_id) LEFT JOIN world63_region_lease_outcome_v1 o USING(lease_id)
 WHERE l.epoch_id=NEW.epoch_id AND l.epoch_at=NEW.epoch_at AND json_extract(l.claim_json,'$.topologyHash')=${manifest} AND ${nativeLease('l')}
 AND i.request_id=NEW.request_id AND i.payload_hash=NEW.payload_hash AND ${intentEq}
 AND o.lease_id IS NULL AND l.expires_real_ms>CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)
 AND ${currentAll('l')}))`));
// The original AFTER receipt invalidates formal heads; after it the frame
// need not be valid. The original outcome guard verifies actual head+receipt.
// Ensure the native generation did not change before final committed outcome.
const outcome=trigger('world63_region_native_journey_outcome_v1','BEFORE INSERT','world63_region_lease_outcome_v1','',
 abort('native regional outcome collision',`${nativeLeaseId('NEW.lease_id')} AND EXISTS(SELECT 1 FROM world63_region_lease_outcome_v1 prior WHERE prior.lease_id=NEW.lease_id)`)+'\n '+abort('native ordinary completion snapshot changed',`NEW.kind='committed' AND ${nativeLeaseId('NEW.lease_id')} AND NOT EXISTS(SELECT 1 FROM world63_region_lease_v1 l WHERE l.lease_id=NEW.lease_id AND ${exactEpoch('l.epoch_id','l.epoch_at')} AND (${allRefs('l')}))`));
const nativeHead=h=>`EXISTS(SELECT 1 FROM world63_region_frame_event_v1 f WHERE f.epoch_id=${h}.epoch_id AND f.epoch_at=${h}.epoch_at AND f.cell_key=${h}.cell_key AND f.revision=${h}.revision AND f.frame_hash=${h}.frame_hash AND ${nativeFrame('f')})`;
const headInsert=trigger('world63_region_native_journey_head_i_v1','BEFORE INSERT','world63_region_frame_head_v1','',abort('native regional head regression',`EXISTS(SELECT 1 FROM world63_region_frame_head_v1 prior WHERE prior.epoch_id=NEW.epoch_id AND prior.epoch_at=NEW.epoch_at AND prior.cell_key=NEW.cell_key AND (${nativeHead('prior')} OR ${nativeHead('NEW')}) AND (NEW.revision<>prior.revision+1 OR NEW.valid<>1))`));
const leaseCellInsert=trigger('world63_region_native_journey_cell_i_v1','BEFORE INSERT','world63_region_lease_cell_v1','',abort('native regional lease cell collision',`${nativeLeaseId('NEW.lease_id')} AND EXISTS(SELECT 1 FROM world63_region_lease_cell_v1 prior WHERE prior.lease_id=NEW.lease_id AND prior.cell_key=NEW.cell_key)`));
const guards=[trigger('world63_region_native_journey_watermark_i_v1','BEFORE INSERT','world63_region_source_watermark_v1','',watermarkConflict+'\n '+abort('native ordinary snapshot generation changed',`${watermarkWhen} AND (NEW.topology_hash IS NOT ${manifest} OR NOT ${exactEpoch('NEW.epoch_id','NEW.epoch_at')} OR NOT ${gen('NEW.receipt_id')})`)),trigger('world63_region_native_journey_watermark_u_v1','BEFORE UPDATE','world63_region_source_watermark_v1',watermarkWhen,watermarkGuard),frames,lease,intent,receipt,outcome,headInsert,leaseCellInsert];
const metaGuards=[
 trigger('world63_region_native_journey_meta_insert_v1','BEFORE INSERT',meta,'',abort('native generation already initialized or invalid origin',`EXISTS(SELECT 1 FROM ${meta}) OR NEW.singleton IS NOT 1 OR NEW.revision IS NOT 1 OR NEW.unavailable IS NOT 0`)),
 trigger('world63_region_native_journey_meta_update_v1','BEFORE UPDATE',meta,'',abort('native generation cannot reset or skip',`NEW.singleton IS NOT OLD.singleton OR NEW.revision IS NOT CASE WHEN OLD.revision<9007199254740991 THEN OLD.revision+1 ELSE OLD.revision END OR NOT (NEW.unavailable IS CASE WHEN OLD.revision>=9007199254740990 THEN 1 ELSE OLD.unavailable END OR OLD.unavailable=0 AND NEW.unavailable=1)`)),
 trigger('world63_region_native_journey_meta_delete_v1','BEFORE DELETE',meta,'',abort('native generation cannot be deleted','1'))
];
const createMeta=`CREATE TABLE ${meta}(singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 revision INTEGER NOT NULL CHECK(typeof(revision)='integer' AND revision BETWEEN 1 AND 9007199254740991),
 unavailable INTEGER NOT NULL CHECK(unavailable IN(0,1))) WITHOUT ROWID`;
export const nativeGenerationReadSQL=`SELECT revision,unavailable FROM ${meta} WHERE singleton=1`;
export const nativeGenerationExistingSchemaExplainSQL=`SELECT f.cell_key,f.revision,f.frame_hash FROM world63_region_frame_head_v1 h
 JOIN world63_region_frame_event_v1 f USING(epoch_id,epoch_at,cell_key,revision)
 JOIN world63_region_source_watermark_v1 w ON w.epoch_id=f.epoch_id AND w.epoch_at=f.epoch_at AND w.cell_key=f.cell_key AND w.category='ordinary-street'
 WHERE f.epoch_id=?1 AND f.epoch_at=?2 AND f.cell_key=?3 AND f.topology_hash=?4 AND h.valid=1
 AND w.valid=1 AND w.source_owner=?5 AND w.source_revision=?6 AND EXISTS(SELECT 1 FROM json_each(f.frame_json,'$.sources') q
 WHERE json_extract(q.value,'$.category')='ordinary-street' AND json_extract(q.value,'$.sourceOwner')=w.source_owner
 AND json_extract(q.value,'$.sourceRevision')=w.source_revision AND json_extract(q.value,'$.receiptId')=w.receipt_id AND json_extract(q.value,'$.sourceDigest')=w.source_digest)`;

// A private observation fence, not a new authority or body source. The
// original coordinator supplies its current private context and processed
// clock, then repeats both after its genuine six-category source capture.
// A durable native mutation anywhere between the two reads invalidates it.
export const nativeEpochSnapshotSQL=`SELECT m.revision,m.unavailable,w.version worldVersion,w.body worldBody,
 json_extract(w.body,'$.now') worldMs,ep.request_id epochId,ep.world_ms epochAt,ep.version epochVersion
 FROM ${meta} m CROSS JOIN society_world w CROSS JOIN (
 SELECT request_id,world_ms,version FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0
 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1
 ) ep WHERE m.singleton=1 AND w.singleton=1 AND json_extract(w.body,'$.format')=2
 AND ((ep.request_id='national-initial-world.formal.v1' AND ep.version=1) OR (ep.request_id='national-initial-world.formal.v2' AND ep.version=2))`;
const nativeScopeKeys=['epochId','epochAt','worldVersion','worldMs','city','topologyHash','clockRevision'];
const nativeScopeEq=(a,b)=>!!a&&!!b&&nativeScopeKeys.every(k=>a[k]===b[k]);
const readHandles=new WeakMap();
const hex64=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const nativeScopeOK=q=>q&&['national-initial-world.formal.v1','national-initial-world.formal.v2'].includes(q.epochId)&&Number.isSafeInteger(q.epochAt)&&q.epochAt>0&&Number.isSafeInteger(q.worldVersion)&&q.worldVersion>0&&Number.isSafeInteger(q.worldMs)&&q.worldMs>=q.epochAt&&Number.isSafeInteger(q.city)&&q.city>=0&&q.city<63&&q.topologyHash===nativeManifest&&Number.isSafeInteger(q.clockRevision)&&q.clockRevision>=0;
const ownKeys=(a,ks)=>a&&Object.getPrototypeOf(a)===Object.prototype&&Object.keys(a).length===ks.length&&ks.every(k=>Object.hasOwn(a,k));
const nativeFrameOwner=f=>Array.isArray(f?.sources)&&f.sources.some(x=>x?.category==='ordinary-street'&&x.sourceOwner===nativeOrdinarySourceOwner);
export function nativeFrameSetInScope(frames){return Array.isArray(frames)&&frames.some(nativeFrameOwner)}
// No execution in this source review. A future original host may call the
// SELECT only, using its existing physical XILE_DB and actual context/clock.
// Handles cannot be fabricated by passing JSON; the original verified owner
// context and all-source verifier remain mandatory and are not supplied here.
export async function readNativeGenerationFence(db,scope,ctx,clock){
 try{
  if(!db?.prepare||!db?.batch||!nativeScopeOK(scope)||!ctx?.map?.at||ctx.clockRunning!==true||ctx.processedMs!==scope.worldMs||
     !['epochId','epochAt','worldVersion','topologyHash'].every(k=>ctx[k]===scope[k])||
     clock?.source!=='formal-committed-processed-clock-v1'||clock.ok!==true||clock.paused!==false||clock.readyForActualActivities!==true||
     !['epochId','epochAt','worldVersion','clockRevision'].every(k=>clock[k]===scope[k])||clock.processedWorldMs!==scope.worldMs)return null;
  const q=await db.prepare(nativeEpochSnapshotSQL).first();
  if(!q||q.unavailable!==0||!Number.isSafeInteger(q.revision)||q.revision<1||q.revision>=9007199254740991||typeof q.worldBody!=='string'||
     !['epochId','epochAt','worldVersion','worldMs'].every(k=>q[k]===scope[k]))return null;
  const handle=Object.freeze({revision:q.revision,scope:Object.freeze(Object.fromEntries(nativeScopeKeys.map(k=>[k,scope[k]])))});
  readHandles.set(handle,{db,worldHash:sha(q.worldBody),epochVersion:q.epochVersion});return handle;
 }catch{return null}
}
export function sameNativeGenerationFence(db,scope,first,last,frames=null){
 try{const a=readHandles.get(first),b=readHandles.get(last);
  if(!a||!b||a.db!==db||b.db!==db||first.revision!==last.revision||a.worldHash!==b.worldHash||a.epochVersion!==b.epochVersion||
     !nativeScopeEq(first.scope,scope)||!nativeScopeEq(last.scope,scope))return false;
  if(frames===null)return true;
  if(!Array.isArray(frames)||frames.length<1||frames.length>9)return false;
  return frames.every(f=>nativeScopeEq(f.scope,scope)&&Array.isArray(f.sources)&&
    f.sources.filter(z=>z?.category==='ordinary-street').length===1&&f.sources.some(z=>z?.category==='ordinary-street'&&z.sourceOwner===nativeOrdinarySourceOwner&&z.complete===true&&
    typeof z.receiptId==='string'&&z.receiptId===nativeGenerationBoundReceiptId(first.revision,z.receiptId.slice(-64))&&hex64(z.sourceDigest)));
 }catch{return false}
}

// Only exact metadata, no business records. No D1 handle or executable
// write port. Installing these clauses is a separate reviewed migration.
// The original six-category verifier, current native receipt and actual
// owner-authorized single NPC step still have to be supplied, not synthesized.
export function prepareNativeJourneyFenceReview(input){
 try{
  if(input===null||typeof input!=='object'||!Array.isArray(input.schema)||input.schema.length!==Object.keys(schemaPins).length||
     input.worker!==originalNativeOwnerPins.worker||input.mapRuntime!==originalNativeOwnerPins.mapRuntime)return null;
  const found=new Map(input.schema.map(x=>[x.name,x.sql]));
  if(found.size!==Object.keys(schemaPins).length||!Object.entries(schemaPins).every(([name,hash])=>typeof found.get(name)==='string'&&sha(found.get(name))===hash))return null;
  const ddl=[createMeta,`INSERT INTO ${meta}(singleton,revision,unavailable) VALUES(1,1,0)`,...metaGuards.map(x=>x.sql),...writers.map(x=>x.sql),...guards.map(x=>x.sql)];
  const rollback=guards.slice().reverse().map(t=>'DROP TRIGGER '+t.name);
  // Rollback must not drop the counter while any native frame/lease depends
  // on it. Retain the counter and source history, after explicit review.
  return Object.freeze({sourceOnly:true,activationAuthorized:false,complete:false,committable:false,deployable:false,
   schemaPins,ownerPins:originalNativeOwnerPins,manifest:nativeManifest,ordinarySourceOwner:nativeOrdinarySourceOwner,
   metaGuardsRetained:true,nativeWritersRetained:true,newRegionalOnly:true,
   emergencyWriterRetirement:'separate approved one-way unavailable transition before disabling generation writers; never reuse this counter/epoch for new proof',
   ddl:Object.freeze(ddl),rollbackTriggersOnly:Object.freeze(rollback),
   requiredAtomicCommitOrder:Object.freeze(['same DB native generation/epoch/head before and after original six-source sampling; original complete source verification','original lease insert','original intent insert','original formal receipt insert','original outcome insert']),
   guardLimit:'coarse-global-native-journey-revision; not a complete ordinary or six-source provider; concurrent normal save may invalidate NPC lease, never vice versa'});
 }catch{return null;}
}
