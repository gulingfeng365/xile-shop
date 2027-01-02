// Pure fictional map design-coordinate audit. Does not create or authorize water geometry.
export function evaluateSurvey(raw,hydrology,transport,grid,block,d){
 if(grid.metre!==24||grid.national!==true||raw.district!=='YD-XL-XLC-YX')throw Error('wrong map/frame');
 const bridge=raw.footways.bridges.find(b=>b.edge.join(',')==='9560,11561,1');
 if(bridge?.water!=='银杏江')throw Error('wrong original river');
 const line=bridge.channel,orig=[8030820,8325080],dx=line[1][0]-line[0][0],dy=line[1][1]-line[0][1],norm=Math.hypot(dx,dy),t=[dx/norm,dy/norm],n=[-t[1],t[0]],q=[orig[0]-line[0][0],orig[1]-line[0][1]],p=[line[0][0]+(q[0]*t[0]+q[1]*t[1])*t[0],line[0][1]+(q[0]*t[0]+q[1]*t[1])*t[1]];
 const major=hydrology.rivers.find(r=>r.id==='R1'),exactSegment=major.path.slice(1).some((r,i)=>[major.path[i],r].every((v,j)=>v.slice(0,2).every((a,k)=>a*grid.pixelsPerKm===line[j][k])));
 if(!exactSegment)throw Error('signed channel disagrees with original hydrology');
 const national=hydrology.rivers.map(r=>({id:r.id,name:r.name,downstream:r.downstream,segments:r.path.length-1,lengthKm:r.path.slice(1).reduce((s,p,i)=>s+Math.hypot(p[0]-r.path[i][0],p[1]-r.path[i][1]),0),sourceWidthM:null,localBridgeWetNominalM:4,planningReserveM:20}));
 const blocks=d.around([p[0]-17000,p[1]-17000,34000,34000]),rows=[];
 for(const b of blocks){for(const lot of b.lots){rows.push({kind:'building',id:lot.id,r:lot.rect},{kind:'parcel',id:lot.id,r:lot.parcel},{kind:'approach',id:lot.id,r:lot.approach});lot.bays.forEach((r,i)=>rows.push({kind:'bay',id:lot.id+':'+(i+1),r}));}for(const k of ['roads','walks','crossings','aprons'])b[k].forEach((r,i)=>rows.push({kind:k,id:[b.i,b.j,b.first,i].join(':'),r}));for(const st of b.stations??[])rows.push({kind:'blockStation',id:st.id,r:st.rect})}
 for(const l of raw.metro.lines)for(const s of l.stations)for(const a of [s,...s.exits??[]])if(a.rect)rows.push({kind:'metroEntrance',id:a.id,r:a.rect});
 for(const s of raw.metro.terminals)if(s.rect)rows.push({kind:'terminal',id:s.id,r:s.rect});
 for(const s of raw.passages)for(const a of s.ends)rows.push({kind:'passageEntrance',id:a.id,r:a.rect});
 const xy=a=>[(a[0]-p[0])*t[0]+(a[1]-p[1])*t[1],(a[0]-p[0])*n[0]+(a[1]-p[1])*n[1]];
 function clip(a,b,L,W,off){const A=xy(a),B=xy(b);A[1]-=off;B[1]-=off;const D=B.map((v,i)=>v-A[i]);let lo=0,hi=1;for(let k=0;k<2;k++){let h=k?W:L;if(!D[k]){if(Math.abs(A[k])>h)return false;continue}let x=(-h-A[k])/D[k],y=(h-A[k])/D[k];lo=Math.max(lo,Math.min(x,y));hi=Math.min(hi,Math.max(x,y));if(lo>hi)return false}return true}
 const tracks=[];for(const l of raw.metro.lines){for(const k of ['track','returnTrack']){for(let i=1;i<(l[k]?.length??0);i++)tracks.push({id:l.id,k,index:i-1,a:l[k][i-1],b:l[k][i],depthM:l.depthM})}}
 const routes=transport.routes.flatMap(r=>r.path.slice(1).map((v,i)=>({id:r.id,mode:r.mode,index:i,a:r.path[i].slice(0,2).map(x=>x*grid.pixelsPerKm),b:v.slice(0,2).map(x=>x*grid.pixelsPerKm)})));
 const roadEdges=raw.footways.roads.map(e=>{const [i,j,axis]=e;return {edge:e,a:[block.streetX(i),block.streetY(j)],b:[block.streetX(i+1-axis),block.streetY(j+axis)],bridge:raw.footways.bridges.some(v=>v.edge.join(',')===e.join(','))}});
 function screen(widthM,offsetM,lengthM=1000){const W=widthM*12,L=lengthM*12,off=offsetM*24,C=[p[0]+n[0]*off,p[1]+n[1]*off],rx=Math.abs(t[0])*L+Math.abs(n[0])*W,ry=Math.abs(t[1])*L+Math.abs(n[1])*W;
  const hits=rows.filter(({r})=>{if(!r||r.length!==4)return false;const [x,y,w,h]=r,dx=x+w/2-C[0],dy=y+h/2-C[1];return Math.abs(dx)<rx+w/2&&Math.abs(dy)<ry+h/2&&Math.abs(dx*t[0]+dy*t[1])<L+Math.abs(t[0])*w/2+Math.abs(t[1])*h/2&&Math.abs(dx*n[0]+dy*n[1])<W+Math.abs(n[0])*w/2+Math.abs(n[1])*h/2});
  const counts={},examples={};for(const h of hits){counts[h.kind]=(counts[h.kind]??0)+1;(examples[h.kind]??=[]);if(examples[h.kind].length<5)examples[h.kind].push(h)}
  const roads=roadEdges.filter(x=>clip(x.a,x.b,L,W,off)),rail=tracks.filter(x=>clip(x.a,x.b,L,W,off)),regional=routes.filter(x=>clip(x.a,x.b,L,W,off));return {widthM,offsetM,lengthM,counts,examples,roadEdges:roads,railTracks:rail,regionalRouteAxes:regional};
 }
 const results=[4,12,20,24,28,30,32,34,36,38,40,50,60,80].map(w=>screen(w,0)).concat([-100,-50,-25,25,50,100].map(o=>screen(40,o)));
 const crossing=roadEdges.filter(r=>['9559,11561,0','9560,11561,0','9560,11561,1'].includes(r.edge.join(','))).map(r=>({...r,normalM:[xy(r.a)[1]/24,xy(r.b)[1]/24],projectedSpanM:Math.abs(xy(r.a)[1]-xy(r.b)[1])/24}));
 const wet=2*48*Math.hypot(1,dx/dy),band=wet+12*Math.abs(dx/dy);
 return {national:{rivers:national,riverCount:national.length,majorCount:national.filter(r=>r.downstream==='sea').length,tributaryCount:national.filter(r=>r.downstream!=='sea').length,segmentCount:national.reduce((s,r)=>s+r.segments,0),totalLengthKm:national.reduce((s,r)=>s+r.lengthKm,0),lakes:hydrology.lakes,actualNationalAssignedWidths:null},local:{bridge:bridge,origin:p,tangent:t,normal:n,blocks:blocks.length,features:rows.length,normalWetM:4,horizontalWetM:wet/24,conservativeHorizontalBandM:band/24,crossing,results},formalWriteAuthorized:false,mayActivate:false,landAuthority:null,projectSurveyAuthority:null,actualOperationalWater:null};
}
