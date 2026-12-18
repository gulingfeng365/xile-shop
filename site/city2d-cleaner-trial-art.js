// Paint-only sandbox attachment. It does not expose actions or work receipts.
export const cleanerLobbyStain=Object.freeze({
 id:'cleaner-lobby-floor-stain:v1',room:'district-0-9:1',x:420,y:490
});
export const cleanerLobbyPreviewCapability='cleaner-lobby-memory-v1';
const target=cleanerLobbyStain;
export function paintCleanerLobbyStain(ctx,view){
 if(view?.visible!==true||view.target!==target)return false;
 ctx.save();ctx.fillStyle='rgba(112,83,55,0.50)';ctx.beginPath();
 ctx.ellipse(target.x,target.y,16,8,0,0,2*Math.PI);ctx.fill();ctx.restore();
 return true
}
export function paintCleanerTrialLobby(ctx,{room,formal,readOnly,fixturePage,workOrder}={}){
 if(formal!==false||readOnly!==false||fixturePage!==true||room!==target.room||
    workOrder?.capability!==cleanerLobbyPreviewCapability||workOrder.objectId!==target.id||
    !['available','claimed'].includes(workOrder.phase))return false;
 return paintCleanerLobbyStain(ctx,{target,visible:true})
}
