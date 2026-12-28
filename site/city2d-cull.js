// Conservative camera-space visibility for outdoor canvas stamps.
// Keep a padded band around the viewport so a roof, shadow, stroke, or
// one-pixel camera shift cannot pop in or clip at the screen edge.
export const VIEW_PAD=2;
export const CULL_MARGIN=48;

export function viewportScreen(cam,w,h,margin=CULL_MARGIN){
 const pad=VIEW_PAD+margin,{sx,sy,scale}=cam;
 return {left:-sx/scale-pad,right:(w-sx)/scale+pad,top:-sy/scale-pad,bottom:(h-sy)/scale+pad}
}

// box.left/top are offsets from the stamp origin to the painted rectangle.
export function rectBeyond(box,i,j,screen){
 return i-box.left>screen.right||i-box.left+box.width<screen.left||
        j-box.top>screen.bottom||j-box.top+box.height<screen.top
}

export function spriteBeyond(i,j,left,top,width,height,screen){
 return rectBeyond({left,top,width,height},i,j,screen)
}
