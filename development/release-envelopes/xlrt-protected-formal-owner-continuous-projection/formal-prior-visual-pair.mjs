// Original formal owner only: ordinary presence may be exactly one verified
// directional walk behind its immutable current head. Never authorize an
// arbitrary third coordinate, a newer stale presence, other movement source,
// role, vehicle or longer history. Actual position remains h/r, not p.
export const formalCurrentOrPriorVisualSQL=`((p.x=h.x AND p.y=h.y) OR (
 r.kind='walk' AND r.source_receipt LIKE 'direction-intent-v1:%' AND p.x=r.x0 AND p.y=r.y0
 AND p.seen<=r.real_ms AND EXISTS(
  SELECT 1 FROM world63_formal_motion_receipts r0
  WHERE r0.epoch_id=r.epoch_id AND r0.epoch_at=r.epoch_at
    AND r0.subject_kind='player' AND r0.subject_key=r.subject_key
    AND r0.cid=r.cid AND r0.generation=r.generation AND r0.topology_hash=r.topology_hash
    AND r0.kind='hold' AND r0.expected_seq=r.expected_seq-1
    AND r0.request_id LIKE 'direction-atomic-hold:%' AND r0.source_receipt=r.source_receipt
    AND r0.x=r.x0 AND r0.y=r.y0 AND r0.x0=r0.x AND r0.y0=r0.y
    AND r.real_ms-r0.real_ms BETWEEN 0 AND 2000 AND p.seen>=r0.real_ms-7000
 )))`;
export function pairedVisualRow(r){
 if(r.visualX===r.x&&r.visualY===r.y)return true;
 return r.receiptKind==='walk'&&typeof r.receiptSource==='string'&&r.receiptSource.startsWith('direction-intent-v1:')&&r.visualX===r.receiptFromX&&r.visualY===r.receiptFromY&&r.seen<=r.receiptReal;
}
