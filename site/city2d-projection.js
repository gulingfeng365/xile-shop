// Orthographic street camera. The horizontal plane is foreshortened;
// vertical brushwork is measured in the same pixels as the Ginkgo facades.
export const groundPitch=.62;
export function upright(c){
 if(!c.orbit)return;
 c.rotate(-c.orbit);
 c.scale(1,1/groundPitch)
}
export function screenLift(a,h){
 const z=a?h/groundPitch:h;
 return [z*Math.sin(a),z*Math.cos(a)]
}
