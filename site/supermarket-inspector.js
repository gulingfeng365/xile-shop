/* 喜乐 · Supermarket miniature inspector. Generic illustrative forms, not scans. */
(function () {
  'use strict';
  const PI = Math.PI, TAU = PI*2, clamp = (n,a,b) => Math.max(a,Math.min(b,n));
  const v = (x,y,z) => [x,y,z];
  const vec = (a,b) => a.map((s,i)=>s-b[i]);
  const cross = (a,b) => v(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]);
  const unit = a => {const d=Math.hypot(...a)||1;return a.map(s=>s/d);};
  const dot = (a,b) => a.reduce((d,s,i)=>d+s*b[i],0);
  const rgb = h => {
    const n=parseInt(h.replace('#',''),16);
    return [n>>16&255,n>>8&255,n&255];
  };
  const mix = (a,b,t) => a.map((n,i)=>Math.round(n*(1-t)+b[i]*t));
  const hash = s => Array.from(s).reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))>>>0,0);
  const tone = ['@b8654c','@bc8840','@628954','@527c94','@8576ac','@cc8160'].map(s=>rgb(s.slice(1)));
  const power = (x,p) => Math.sign(x)*Math.pow(Math.abs(x),p);
  const local = (p,c,r=0) => v(c[0]+p[0]*Math.cos(r)-p[1]*Math.sin(r),c[1]+p[0]*Math.sin(r)+p[1]*Math.cos(r),c[2]+p[2]);
  const bakeryCloseups=new Set(['milk-toast','butter-croissants','portuguese-egg-tarts']);
  const bakeNoise=n=>{const f=Math.sin(n*127.1+311.7)*43758.5453;return f-Math.floor(f);};
  function build(product,closeup=false) {
    const id=String(product.id||''), art=String(product.art||''), name=String(product.name||'商品');
    const faces=[];
    const chosen={
      'whole-fresh-milk':'477994','unsweetened-soy-milk':'667438','plain-yogurt':'5660a1',
      'cheese-slices':'bd652e','japonica-rice':'735650','dried-wheat-noodles':'94612d',
      'quick-rolled-oats':'9a6941','cornstarch':'788641','soybean-oil':'c08c2d',
      'rice-vinegar':'874839','light-soy-sauce':'813326','crunchy-peanut-butter':'9e553c',
      'pork-cabbage-dumplings':'888d52','frozen-corn-kernels':'d39722','vanilla-ice-cream':'8f609f',
      'lemon-dish-soap':'c79521','unscented-laundry-liquid':'628aa0','unscented-handwash':'548b81',
      'drawstring-trash-bags':'334d54','microfiber-cloths':'7d6097','zip-food-bags':'496e98',
      'facial-tissues':'a7825c','mint-toothpaste':'2c826e','cotton-swabs':'668f99',
      'daytime-pads':'97698f','plain-soda-crackers':'366879','roasted-nori-crisps':'3d624b','unsweetened-oolong':'60703d'
    }[id];
    const rgbA=chosen?rgb(chosen):tone[hash(id)%tone.length], pale=rgb('faf2dd'), wheat=rgb('dda952'), wood=rgb('6c4730');
    const ivory=rgb('f5eee0'), green=rgb('639554'), red=rgb('cf493c'), golden=rgb('edbb45');
    const pkg=(a,b)=>mix(rgbA,rgb(b||'fff8e9'),a);
    function face(points,c,tag) {
      const n=unit(cross(vec(points[1],points[0]),vec(points[2],points[0])));
      if (Math.hypot(...n)>.01) faces.push({points,c,n,tag});
    }
    function box(x,y,z,w,h,d,c,roll=0) {
      const [a,b,e]=[w/2,h/2,d/2];
      const p=[v(-a,-b,-e),v(a,-b,-e),v(a,b,-e),v(-a,b,-e),v(-a,-b,e),v(a,-b,e),v(a,b,e),v(-a,b,e)].map(i=>local(i,v(x,y,z),roll));
      [[0,3,2,1],[4,5,6,7],[0,4,7,3],[5,1,2,6],[3,7,6,2],[0,1,5,4]].forEach((q,i)=>face(q.map(j=>p[j]),i===4?mix(c,ivory,.17):c));
      return p;
    }
    // Small separate parts keep range props readable as manufactured objects.
    // Finish tags feed the studio highlight pass without external textures.
    function hardware(x,y,z,w,h,d,c,roll=0,finish='metal') {
      const start=faces.length;box(x,y,z,w,h,d,c,roll);
      for(let i=start;i<faces.length;i++)faces[i].tag='finish:'+finish;
    }
    function seam(x,y,z,w,h,d,c,roll=0) {
      hardware(x,y,z,w,h,d,c,roll,'rubber');
    }
    // Each slice is [height, x radius, z radius, color for the next strip, x offset, z offset].
    function lathe(rows,c,center=v(0,0,0),roll=0,N=24,exp=1,scallop=0,caps=true) {
      const rings=rows.map(row=>Array.from({length:N},(_,i)=>{
        const t=TAU*i/N, s=1+scallop*Math.cos(5*t);
        return local(v((row[4]||0)+row[1]*power(Math.cos(t),exp)*s,row[0],(row[5]||0)+(row[2]??row[1])*power(Math.sin(t),exp)*s),center,roll);
      }));
      for (let j=1;j<rings.length;j++) for(let i=0;i<N;i++){
        const k=(i+1)%N,m=rows[j-1][3]||c;
        const light=.03*(1+Math.sin(i*71+j*45+hash(id)));
        face([rings[j-1][i],rings[j][i],rings[j][k],rings[j-1][k]],mix(m,ivory,light));
      }
      if(caps) for(const [j,order] of [[0,1],[rings.length-1,-1]]){
        const r=rows[j];let flat=rings[j].slice();if(order<0)flat.reverse();
        // Regular ring ordering gives -Y on the floor and +Y at the top.
        if(r[1]>.006)face(flat,c);
      }
    }
    function ell(x,y,z,rx,ry,rz,c,roll=0,scallop=0,N=18) {
      const rows=Array.from({length:10},(_,i)=>{
        const t=-PI/2+ i*PI/9, base=Math.max(.011,Math.cos(t));
        return [Math.sin(t)*ry,base*rx,base*rz];
      });
      lathe(rows,c,v(x,y,z),roll,N,1,scallop);
    }
    function leaf(x,y,z,h,roll,c){
      ell(x,y,z,.15,h,.045,c,roll,0,12);
      const t=local(v(0,0,.04),v(x,y,z),roll);
      box(...t,.019,h*1.56,.014,mix(c,pale,.4),roll);
    }
    function label(x,y,z,w,h,r=0) {
      const pts=[v(-w/2,-h/2,0),v(w/2,-h/2,0),v(w/2,h/2,0),v(-w/2,h/2,0)].map(t=>local(t,v(x,y,z),r));
      face(pts,/^range-/.test(id)?mix(rgbA,ivory,.81):rgbA,'label');
      if(!/^range-/.test(id)&&z>.08&&Math.abs(x)<.05&&!['meat','seafood'].includes(art)){
        const back=[v(w*.42,-h*.42,0),v(-w*.42,-h*.42,0),v(-w*.42,h*.42,0),v(w*.42,h*.42,0)].map(t=>local(t,v(x,y,-z),r));
        face(back,rgbA,'back-label');
      }
    }
    function curvy(x,y,z,s,c,roll=0,soft=false) {
      const N=11,M=soft?10:7;
      const rings=Array.from({length:N+1},(_,j)=>{
        const t=(soft?3.37:3.41)+(soft?2.40:2.73)*j/N, taper=.022+(soft?.173:.136)*Math.pow(Math.sin(PI*j/N),.42),rad=soft?.66:.78;
        return Array.from({length:M},(_,i)=>{
          const a=TAU*i/M;
          return local(v(s*(rad+taper*Math.cos(a))*Math.cos(t),s*((rad+taper*Math.cos(a))*Math.sin(t)+.37),s*taper*Math.sin(a)),v(x,y,z),roll);
        });
      });
      for(let j=1;j<rings.length;j++)for(let i=0;i<M;i++){
        const k=(i+1)%M;
        let points=[rings[j-1][i],rings[j][i],rings[j][k],rings[j-1][k]];
        // Curved tubes use an explicit outward check rather than mirrored geometry guesses.
        const b=points.reduce((s,p)=>s.map((q,l)=>q+p[l]/4),v(0,0,0));
        const ringCenter=[...rings[j-1],...rings[j]].reduce((s,p)=>s.map((q,l)=>q+p[l]/(2*M)),v(0,0,0));
        if(dot(cross(vec(points[1],points[0]),vec(points[2],points[0])),vec(b,ringCenter))<0)points=points.reverse();
        face(points,mix(c,soft?ivory:wood,soft?(j%3===0?.4:.06):((j===1||j===N)?.52:.015*i)));
      }
    }
    if(/^range-/.test(id)){
      // sealedRangeArtV5: abstract, opaque arcade display props with material-specific paint.
      const color=rgb;
      function deck(c,cx,cy,cz,w,h,d,corner=.63){
        const start=faces.length;
        lathe([[-h*.50,w*.82,d*.80],[-h*.42,w*.94,d*.94],[-h*.22,w,d],[h*.20,w,d],[h*.43,w*.94,d*.94],[h*.50,w*.82,d*.80]],c,v(cx,cy,cz),0,36,corner);
        for(let n=start;n<faces.length;n++)faces[n].tag=n>=faces.length-2?'finish:ceramic':'finish:rim';
      }
      function pad(c,cx,y,cz,w,d,angle=0){
        const points=Array.from({length:36},(_,i)=>{const a=TAU*(35-i)/36,t=Math.cos(a)*w,u=Math.sin(a)*d;
          return v(cx+t*Math.cos(angle)-u*Math.sin(angle),y,cz+t*Math.sin(angle)+u*Math.cos(angle));});
        face(points,c,'finish:aqua');
      }
      function burst(c,cx,y,cz,r,inner,n=5){
        const p=Array.from({length:n*2},(_,i)=>{const a=-(i+.5)*PI/n,x=i%2?inner:r;return v(cx+x*Math.cos(a),y,cz+x*Math.sin(a));});
        // Fan of convex facets preserves the scalloped badge.
        for(let j=0;j<p.length;j++)face([v(cx,y,cz),p[j],p[(j+1)%p.length]],c);
      }
      function piping(c,cx,y,cz,w,d){
        for(let j=0;j<32;j++){
          const a=(j/32)*TAU,b=((j+1)/32)*TAU, n=(z,k)=>[cx+Math.cos(z)*(w+k),y,cz+Math.sin(z)*(d+k)];
          face([n(a,0),n(b,0),n(b,-.035),n(a,-.035)],c);
        }
      }
      if(id==='range-glow-launcher'){
        // Wide sealed disc: ceramic frame, blue inlay, and painted teal traces.
        deck(color('183d54'),0,-.237,0,1.12,.314,.734,.88);
        deck(color('28728c'),0,-.068,0,1.18,.211,.778,.86);
        deck(color('b5ded6'),-.030,.072,0,1.066,.160,.655,.84);
        deck(color('c2f2de'),-.052,.151,-.012,.925,.078,.535,.86);
        deck(color('236674'),-.027,.180,-.015,.807,.068,.453,.87);
        pad(color('175060'),-.021,.216,-.015,.764,.432);
        pad(color('397789'),-.095,.226,-.055,.605,.328,.080);
        for(const offset of [0,PI]){
          for(const [i,start] of [0.18,.90,1.65].entries()){
            const q=Array.from({length:8},(_,j)=>{
              const f=(j<4?3-j:j-4)/3,a=start+offset+f*.43,r=j<4?1:.92;
              return v(-.015+Math.cos(a)*.70*r,.234,-.014+Math.sin(a)*.385*r);
            });
            face(q,color(i===1?'53d8c4':'a7f3dc'));
          }
        }
        burst(color('e1fbde'),-.035,.248,-.009,.255,.084,4);
        for(let i=0;i<3;i++) ell(.62+i*.067,.215,-.127+i*.074,.032,.022,.030,color(i===1?'edd2a0':'96ead7'),0,0,12);
        piping(color('69beae'),0,-.382,0,.94,.578);
      }else if(id==='range-starbridge-c1'||id==='range-windwatch-s2'||id==='range-grayridge-r1'){
        // opaqueArcadeShellV3: closed painted display shapes, not scale models.
        const compact=id==='range-starbridge-c1';
        function block(profile,depth,cut,hex,material='satin'){
          const c=color(hex), middle=profile.reduce((m,p)=>[m[0]+p[0]/profile.length,m[1]+p[1]/profile.length],[0,0]);
          const contour=profile.flatMap((p,i)=>{
            const prev=profile[(i+profile.length-1)%profile.length],next=profile[(i+1)%profile.length];
            const corner=q=>p.map((x,j)=>x+(q[j]-x)*Math.min(.48,cut/Math.hypot(q[0]-p[0],q[1]-p[1])));
            const first=corner(prev),last=corner(next);
            return [0,.23,.50,.77,1].map(t=>first.map((q,j)=>(1-t)**2*q+2*t*(1-t)*p[j]+t*t*last[j]));
          });
          const ring=(size,z)=>contour.map(([x,y])=>v(middle[0]+(x-middle[0])*size,middle[1]+(y-middle[1])*size,z));
          const bevel=[[-.50,.943],[-.48,.972],[-.44,.990],[-.36,1],[.36,1],[.44,.990],[.48,.972],[.50,.943]];
          const rings=bevel.map(([z,r])=>ring(r,z*depth));
          face(rings[0].slice().reverse(),c,'finish:'+material);face(rings.at(-1),c,'finish:'+material);
          for(let k=0;k<rings.length-1;k++)for(let i=0;i<contour.length;i++){
            const j=(i+1)%contour.length;
            face([rings[k][i],rings[k][j],rings[k+1][j],rings[k+1][i]],k===3?c:mix(c,ivory,.07+(k%3)*.022),'finish:rim');
          }
        }
        // Painted color and paneling only. The markings carry no controls or hardware.
        function badge(profile,depth,hex,material='enamel'){
          for(const sign of [-1,1]){
            let p=profile.map(([x,y])=>v(x,y,sign*depth));
            if(sign<0)p=p.slice().reverse();
            face(p,color(hex),'finish:'+material);
          }
        }
        if(id==='range-grayridge-r1'){
          block([[-1.39,-.16],[-.80,-.19],[-.48,-.01],[-.58,.13],[-1.39,.07]],.34,.065,'666c57','lacquer');
          block([[-.65,-.12],[-.22,-.23],[.18,-.12],[.60,-.02],[1.27,.003],[1.44,.10],[1.31,.23],[-.48,.20]],.40,.055,'475851');
          block([[-.48,.17],[1.23,.19],[1.41,.25],[1.24,.34],[-.58,.34]],.37,.07,'7a8981');
          badge([[-1.23,-.092],[-.91,-.108],[-.80,-.05],[-1.24,.010]],.171,'a0a087');
          badge([[-.437,-.076],[.02,-.090],[.69,.034],[.66,.096],[-.40,.052]],.202,'6d8070');
          badge([[-.319,-.037],[-.09,-.053],[-.04,-.025],[-.285,-.009]],.205,'b8aa7d');
          badge([[-.34,.237],[.83,.239],[.94,.281],[-.35,.291]],.189,'a1ada0');
          badge([[.96,.239],[1.087,.238],[1.15,.274],[1.04,.276]],.189,'576861');
          hardware(1.57,.225,0,.42,.105,.14,rgb('202a2d'));
          hardware(1.78,.228,0,.11,.15,.25,rgb('11191d'));
          hardware(.22,.455,0,.98,.055,.16,rgb('20272b'));
          for(let i=0;i<5;i++)hardware(-.26+i*.22,.488,0,.11,.032,.20,rgb('60706b'));
          hardware(-.42,-.235,0,.36,.39,.31,rgb('2f3936'),-.08,'rubber');
          hardware(.02,-.06,0,.20,.28,.24,rgb('202a2b'),-.08);
          for(let i=0;i<7;i++)seam(-.84+i*.11,-.02,-.255,.045,.06,.018,rgb('a6ac9d'));
          seam(.66,.105,.205,.42,.026,.018,rgb('bec4b3'));
        }else if(compact){
          block([[-.82,-.22],[.29,-.16],[.83,.055],[.79,.21],[-.84,.22]],.36,.049,'374a5f');
          block([[.05,-.20],[.32,-.18],[.42,-.23],[.06,-.29]],.18,.026,'73879a');
          block([[-.31,-.21],[-.21,-.27],[.08,-.28],[.10,-.21],[.04,-.19]],.21,.034,'4a6275');
          block([[-1.01,-.66],[-.40,-.73],[-.01,-.19],[-.10,.03],[-.64,.06]],.50,.085,'b4b8ac','ceramic');
          block([[-.93,.13],[.91,.13],[1.04,.23],[.99,.48],[-.80,.53],[-.98,.43]],.50,.058,'486f9c');
          badge([[-.875,-.579],[-.48,-.642],[-.22,-.255],[-.18,-.185],[-.57,-.177]],.254,'cccbc0','ceramic');
          badge([[-.776,-.501],[-.535,-.546],[-.417,-.372],[-.676,-.407]],.258,'89969c');
          badge([[-.717,-.411],[-.421,-.461],[-.396,-.429],[-.694,-.376]],.26,'e4dfcc');
          badge([[-.744,.262],[.52,.228],[.726,.280],[.607,.382],[-.637,.392]],.253,'375778');
          badge([[-.676,.290],[.458,.265],[.53,.294],[.472,.310],[-.625,.338]],.256,'8ebccc');
          badge([[-.78,.364],[-.656,.349],[-.617,.375],[-.736,.397]],.256,'d6e1d3');
          hardware(.58,.235,0,.78,.115,.30,rgb('1b2835'));
          hardware(1.02,.22,0,.28,.105,.22,rgb('111920'));
          hardware(1.18,.30,0,.075,.14,.11,rgb('9ca69f'));
          hardware(.26,-.24,0,.16,.16,.19,rgb('1c2935'));
          hardware(-.57,-.31,0,.34,.055,.20,rgb('aab2ac'),-.05,'rubber');
          for(let i=0;i<5;i++)seam(-.73+i*.12,-.11,-.264,.045,.06,.018,rgb('d0d1c6'));
        }else{
          block([[-.84,-.195],[.39,-.13],[.91,.055],[.91,.21],[-.90,.22]],.36,.058,'8b7864');
          block([[-.24,-.206],[.13,-.29],[.36,-.25],[.47,-.16],[.36,-.16],[.10,-.216]],.22,.038,'6a6151');
          block([[-1.01,-.71],[-.46,-.72],[-.19,-.57],[-.03,-.03],[-.78,.08]],.49,.077,'5c4b41','lacquer');
          block([[-.98,.17],[.99,.13],[1.19,.20],[1.17,.38],[.91,.51],[-.86,.53],[-1.00,.42]],.48,.076,'4e555b');
          badge([[-.89,-.621],[-.55,-.629],[-.30,-.510],[-.19,-.183],[-.42,-.15],[-.66,-.239]],.248,'a07256','lacquer');
          badge([[-.796,-.549],[-.600,-.602],[-.357,-.482],[-.401,-.445],[-.569,-.545],[-.776,-.521]],.252,'715649');
          badge([[-.729,-.476],[-.560,-.525],[-.419,-.441],[-.409,-.417],[-.572,-.496],[-.714,-.456]],.253,'c59771');
          badge([[-.80,.265],[.784,.230],[.998,.274],[.889,.376],[-.65,.394]],.243,'3e474e');
          badge([[-.686,.256],[.759,.218],[.855,.246],[.751,.270],[-.697,.306]],.247,'aa9273');
          badge([[-.663,.354],[-.497,.354],[-.427,.390],[-.586,.410]],.247,'838b80');
          hardware(.62,.23,0,.90,.12,.32,rgb('222c31'));
          hardware(1.12,.215,0,.30,.10,.22,rgb('141b1e'));
          hardware(1.29,.29,0,.075,.14,.11,rgb('a28b6f'));
          hardware(.28,-.25,0,.18,.17,.20,rgb('1e2425'));
          hardware(-.55,-.32,0,.40,.06,.21,rgb('45382f'),-.05,'rubber');
          for(let i=0;i<5;i++)seam(-.78+i*.13,-.14,-.266,.05,.06,.018,rgb('b78f70'));
        }
      }
    }else if(art==='apple'){
      const apple=[[-.70,.21],[-.63,.45],[-.40,.62],[-.02,.75],[.35,.82],[.61,.72],[.69,.51],[.58,.16],[.54,.015]];
      const packed=closeup&&id==='red-fuji-apples';
      const layers=packed?[[-.47,.34,-.39,.51,-.16,'c13739'],[.49,.32,-.43,.50,.15,'d35340'],[-.52,-.38,.43,.52,-.13,'d94735'],[.51,-.43,.42,.51,.14,'b7353c']]:
        [[-.43,-.38,.28,.62,-.18,'c13739'],[.47,-.39,.21,.61,.15,'d35340'],[.07,.22,-.33,.69,-.17,'d94735'],[.41,.35,-.12,.49,.26,'b7353c']];
      for(const [x,y,z,k,r,t] of layers){
        const c=v(x,y,z);
        lathe(apple.map(([yy,rr])=>[yy*k,rr*k]),rgb(t),c,r,26,1,.067);
        const st=local(v(.03*k,.70*k,.02*k),c,r);
        box(...st,.055*k,.30*k,.055*k,wood,r-.25);
        if(k>.65)leaf(x+.17,y+.67,z,.19,-.94,green);
      }
      if(packed){
        // Two heat-sealed films and gussets outline the clear package, rather than painting a solid opaque poster.
        const front=[v(-.99,-.82,.90),v(.99,-.82,.90),v(1.04,.84,.78),v(.82,1.06,.68),v(-.85,1.06,.68),v(-1.04,.84,.78)];
        const back=front.map(([x,y,z])=>v(x,y,-z));
        face(front,rgb('d6efe8'),'plastic-wrap');face(back.slice().reverse(),rgb('d6efe8'),'plastic-wrap');
        for(let i=0;i<front.length;i++){
          const j=(i+1)%front.length;
          face([front[j],front[i],back[i],back[j]],rgb('c8e5db'),'plastic-wrap');
        }
        face([v(-.83,1.015,.681),v(.81,1.015,.681),v(.81,1.064,.67),v(-.83,1.064,.67)],rgb('d6efe8'),'plastic-seal');
        face([v(.81,1.015,-.681),v(-.83,1.015,-.681),v(-.83,1.064,-.67),v(.81,1.064,-.67)],rgb('d6efe8'),'plastic-seal');
        box(0,-.77,.91,1.70,.09,.032,rgb('eed8ad'));
      }
    } else if(art==='fruit'){
      if(/banana|香蕉/.test(id+name)){
        for(const [x,y,z,s,r] of [[-.17,.20,-.31,.99,.59],[-.03,.03,.12,1.08,.56],[.11,-.17,.46,1,.51]])curvy(x,y,z,s,golden,r);
        box(-.56,.42,-.05,.13,.29,.28,rgb('888a44'),-.55);
      }else if(/blueberr|蓝莓/.test(id+name)){
        [[-.50,-.20,.02],[.02,-.31,.32],[.49,-.25,-.04],[-.12,.21,-.20],[.32,.22,.26]].forEach(([x,y,z],i)=>{
          const c=rgb(i%2?'6d7cad':'495c98');ell(x,y,z,.33,.31,.31,c);
          lathe([[y+.27,.105],[y+.321,.077],[y+.316,.026]],rgb('333f72'),v(x,0,z),0,8);
        });
      }else{
        [[-.44,-.22,.15],[.46,-.23,.01],[.03,.43,-.14]].forEach(([x,y,z],i)=>ell(x,y,z,.51,.45,.47,rgb(i===2?'f79834':'ed8a2b'),0,.02));
        leaf(.25,.82,-.10,.23,-.83,green);
      }
    }else if(art==='vegetable'){
      if(/carrot|胡萝卜/.test(id+name)){
        for(const [x,z,r] of [[-.42,-.15,-.39],[.31,.27,.28]]) {
          lathe([[-.91,.028],[-.76,.073],[-.33,.16],[.20,.24],[.54,.27],[.62,.14]],rgb('ed842e'),v(x,0,z),r,16);
          for(const o of [-.25,.05,.32])leaf(x-.20,.80,z,.33,r+o,green);
        }
      }else if(/tomato|番茄/.test(id+name)){
        [[-.51,-.13,.12],[.43,-.32,.20],[.15,.37,-.17]].forEach(([x,y,z])=>{
          ell(x,y,z,.52,.44,.48,red,0,.026);
          for(let i=-2;i<=2;i++)leaf(x+i*.10,y+.40,z,.14,i*.45,green);
        });
      }else if(/cucumber|黄瓜/.test(id+name)){
        ell(.04,.04,-.13,.25,1.04,.27,rgb('39724b'),.72,.05);
        ell(.10,-.28,.29,.26,.85,.27,rgb('4b8752'),.93,.06);
      }else if(/potato|土豆/.test(id+name)){
        ell(-.37,-.28,.16,.55,.43,.49,rgb('c49759'),.15,.038);
        ell(.47,-.23,.09,.53,.42,.48,rgb('bb8d4d'),-.37,.038);
        ell(.10,.35,-.12,.53,.40,.42,rgb('d0ab68'),.29,.038);
      }else if(/shiitake|香菇/.test(id+name)){
        for(const [x,y,z,r] of [[-.37,-.21,.15,-.21],[.45,-.12,-.20,.25]]){
          ell(x,y-.16,z,.15,.48,.14,ivory,r);ell(x,y+.24,z,.52,.235,.47,rgb('987045'),r,.035);
          ell(x,y+.33,z,.45,.26,.41,rgb('795234'),r,.035);
        }
      }else {
        for(const [i,r] of [-.67,-.32,0,.34,.66].entries()){
          const x=(i-2)*.19;
          ell(x,-.35,.13-i*.045,.18,.55,.13,rgb('b8cd91'),r);
          leaf(x,.29-(Math.abs(i-2)*.05),.06-i*.045,.64,r,rgb(i%2?'639359':'4b8555'));
        }
      }
    }else if(closeup&&bakeryCloseups.has(id)){
      // Inspect the sold portions, not a stand-in for a whole package.
      if(id==='milk-toast'){
        const outline=[[-.57,-.62],[.59,-.62],[.59,.21],[.66,.34],[.63,.48],[.49,.60],[.26,.66],[.02,.655],[-.25,.68],[-.48,.61],[-.625,.50],[-.665,.36],[-.55,.23]];
        const contour=outline.flatMap(([x,y],i)=>{
          const a=outline[(i+outline.length-1)%outline.length],b=outline[(i+1)%outline.length];
          return [[x*.78+a[0]*.22,y*.78+a[1]*.22],[x*.78+b[0]*.22,y*.78+b[1]*.22]];
        });
        for(let i=0;i<6;i++){
          const roll=(i-2.5)*.044,center=v((i-2.5)*.058,(i-2.5)*.022,(i-2.5)*.237);
          const globe=(a,b,depth)=>local(v(a,b,depth),center,roll);
          const loop=(k,depth)=>contour.map(([x,y])=>globe(x*k,y*k,depth));
          const base=rgb(i%3===0?'b97640':i%3===1?'bf7c43':'ac693a'),honey=rgb('e6a76b');
          function join(from,to,c,flip=false){
            for(let j=0;j<from.length;j++){
              const k=(j+1)%from.length, p=[from[j],from[k],to[k],to[j]];
              const shade=.075+.11*clamp(contour[j][1]+.131,0,1)+.047*bakeNoise(i*791+j*17);
              face(flip?p.reverse():p,mix(c,honey,shade));
            }
          }
          const rear=loop(.94,-.102),back=loop(1,-.074),front=loop(1,.074),forward=loop(.94,.102);
          join(rear,back,base);join(back,front,base);join(front,forward,base);
          // Continuous annular crust: the pale crumb is no longer hidden by a full cap.
          for(const sign of [-1,1]){
            const edge=sign<0?rear:forward, middle=loop(.878,sign*.108), crumb=loop(.805,sign*.111);
            join(edge,middle,rgb('c98b54'),sign<0);join(middle,crumb,rgb('deaa70'),sign<0);
            face(sign<0?crumb.slice().reverse():crumb,rgb(i%2?'f4ddb0':'f2d9a7'),'bake:sponge');
            faces.at(-1).uv=[globe(-.565,.57,sign*.111),globe(.565,.57,sign*.111),globe(-.565,-.57,sign*.111)];
          }
        }
      }else{
        const paper=rgb(id==='butter-croissants'?'b99876':'bba38c');
        lathe([[-.475,.98,.70],[-.436,1.08,.81],[-.392,1.09,.82],[-.368,1.047,.775]],paper,v(0,0,0),0,22,.28);
        lathe([[-.368,1.037,.77],[-.354,1.013,.745]],rgb('e7dbc1'),v(0,0,0),0,22,.30);
        if(id==='butter-croissants'){
          function crescent(cx,cy,cz,scale,yaw,variant){
            const N=30,M=18,c=Math.cos(yaw),s=Math.sin(yaw);
            const at=(x,y,z)=>v(cx+scale*(x*c-z*s),cy+y*scale,cz+scale*(x*s+z*c));
            const arcs=Array.from({length:N+1},(_,i)=>{
              const a=-1.64+i*3.28/N,p=Math.max(0,Math.cos(a*.952)),r0=.022+.334*Math.pow(p,.83);
              const center=[Math.sin(a)*.895,.069+p*.049,.54*(.54-Math.cos(a))];
              const tangent=unit(v(.895*Math.cos(a),0,.54*Math.sin(a)));
              return {center:at(...center),ring:Array.from({length:M},(_,j)=>{
                const b=TAU*j/M,phase=(i+variant*.23)/3.38,layer=Math.pow(p,.55)*(.011*Math.sin(TAU*phase)+.007*Math.sin(TAU*phase*1.89+Math.sin(b)*.5));
                const r=r0+layer+.009*Math.sin(b*3+a*7+variant)*p;
                return at(center[0]-tangent[2]*Math.cos(b)*r,center[1]+Math.sin(b)*r*.88,center[2]+tangent[0]*Math.cos(b)*r);
              })};
            });
            const base=rgb(variant?'b57640':'ac6835'),gold=rgb('e8ad64');
            for(let i=1;i<arcs.length;i++)for(let j=0;j<M;j++){
              const k=(j+1)%M,wa=arcs[i-1],wb=arcs[i],ps=[wa.ring[j],wa.ring[k],wb.ring[k],wb.ring[j]];
              const center=wa.center.map((v,i)=>(v+wb.center[i])*.5);
              if(dot(cross(vec(ps[1],ps[0]),vec(ps[2],ps[0])),vec(ps[0],center))<0)ps.reverse();
              const b=TAU*(j+.5)/M,glaze=(Math.sin(b)+1)*.5;
              const lam=Math.sin((i+variant*.23)*TAU/3.38+.25*Math.sin(b));
              const darkness=clamp(.39+lam*.118+glaze*.267+bakeNoise(i*101+j*13+variant)*.074,0,1);
              face(ps,mix(base,gold,darkness),'bake:glaze');
            }
            for(const [i,n] of [[0,1],[N,N-1]]){
              const ps=arcs[i].ring.slice();
              if(dot(cross(vec(ps[1],ps[0]),vec(ps[2],ps[0])),vec(arcs[i].center,arcs[n].center))<0)ps.reverse();
              face(ps,rgb('b17845'));
            }
          }
          crescent(-.145,-.162,.347,.99,-.23,0);
          crescent(.258,-.14,-.405,.913,.11,1);
        }else{
          for(const [i,[x,z,k]] of [[-.50,-.40,1],[.484,-.379,.974],[-.48,.405,.960],[.514,.398,1.013]].entries()){
            const y=-.346,c=v(x,y,z),crust=rgb(i%2?'bb793d':'c28144'),lam=rgb(i%2?'e5a75a':'ebad65');
            const row=(h,r,col)=>[h*k,r*k,r*k,col];
            lathe([row(0,.238),row(.037,.312),row(.111,.35),row(.205,.412),row(.296,.449,lam),row(.327,.434),row(.333,.405),row(.305,.363)],crust,c,0,28,1,.063,false);
            const a=i*.51, radius=.38*k, top=y+.320*k;
            const at=(u,w)=>v(x+(u*Math.cos(a)-w*Math.sin(a))*k,top,z+(u*Math.sin(a)+w*Math.cos(a))*k);
            const disc=Array.from({length:30},(_,j)=>{const t=TAU*(29-j)/30;return v(x+Math.cos(t)*radius,top,z+Math.sin(t)*radius);});
            face(disc,rgb(i%2?'f0c77f':'f3cb85'),'bake:custard');
            faces.at(-1).uv=[at(-.385,-.385),at(.385,-.385),at(-.385,.385)];
          }
        }
      }
    }else if(art==='bread'||art==='pastry'){
      if(/croissant|可颂/.test(id+name)){
        curvy(0,-.04,.02,1.48,wheat,-.13,true);
        ell(0,-.08,-.01,.54,.44,.43,rgb('d19a51'),.15);
        for(let i=-2;i<=2;i++)ell(i*.18,-.03-Math.abs(i)*.03,.04,.16,.44-Math.abs(i)*.045,.48-Math.abs(i)*.055,wheat,-i*.19);
      }else if(/tarts|蛋挞/.test(id+name)){
        lathe([[-.47,.52],[-.43,.65],[-.30,.69],[.11,.91],[.21,.93],[.25,.87]],wheat,v(0,0,0),0,32,1,.043);
        lathe([[.228,.81],[.257,.84],[.284,.77],[.30,.012]],rgb('f5ce74'),v(0,0,0),0,26);
        [[.4,.36],[-.15,-.26],[-.39,.31]].forEach(([x,z],i)=>ell(x,.296,z,.11+i*.016,.013,.085,rgb('bb7847'),0,0,10));
      }else if(/toast|吐司/.test(id+name)){
        const c=rgb('ca8f55');
        lathe([[-.65,.54,.61],[-.54,.64,.68],[.31,.64,.68],[.51,.73,.66],[.68,.62,.60],[.75,.42,.45]],c,v(0,0,0),0,24,.30);
      }else{
        [v(-.40,-.29,.19),v(.43,-.25,.13),v(0,.23,-.24)].forEach((p,i)=>ell(...p,.56,.38,.50,rgb(i===1?'ca8d55':'ce9d61'),0,.027));
      }
    }else if(art==='egg'){
      lathe([[-.69,.74,.56],[-.62,.89,.62],[-.48,.88,.62]],rgb('b9a988'),v(0,0,0),0,24,.32);
      [v(-.55,-.06,.14),v(.53,-.05,.22),v(0,.19,-.40)].forEach((p,i)=>ell(...p,.32,.50,.34,rgb(i===1?'dec3a5':'eee0c7')));
    }else if(art==='meat'||art==='seafood'){
      const tray=rgb(art==='seafood'?'557f9a':'d6aeab');
      lathe([[-.66,.85,.64],[-.60,.93,.71],[-.46,.92,.70]],tray,v(0,0,0),0,24,.34);
      if(art==='seafood'){
        [[-.33,-.16,.36,.67,.5],[.24,-.08,-.06,.71,-.3],[-.31,.08,-.29,.62,-.17],[.42,-.20,.29,.53,-.4]].forEach(a=>curvy(a[0],a[1],a[2],a[3],rgb('ed9a87'),a[4],true));
      }else if(/pork|猪/.test(id+name)){
        ell(-.07,-.18,-.16,.82,.31,.36,rgb('cf847f'),.28,.03);
        ell(.20,-.28,.34,.66,.28,.28,rgb('eaa5a4'),.34);
      }else{
        ell(-.27,-.23,.24,.61,.31,.43,rgb('d9998e'),-.34,.05);
        ell(.31,-.15,-.23,.56,.36,.45,rgb('e7aa99'),.41,.07);
      }
      label(0,-.52,.697,.77,.19);
    }else if(art==='toothbrush'){
      lathe([[-1.06,.085,.059],[-1,.127,.078],[-.58,.134,.080],[-.31,.091,.049],[.28,.062,.038,null,.071],[.48,.085,.044,null,.11],[.90,.113,.064,null,.12],[1.02,.063,.04,null,.10]],pkg(.22),v(0,0,0),-.40,18);
      const b=local(v(.112,.74,.083),v(0,0,0),-.40);
      for(let i=-1;i<=1;i++)for(let j=0;j<4;j++){
        const s=local(v(i*.049,(j-1.5)*.088,0),b,-.40);
        box(...s,.038,.069,.109,j%2?ivory:rgb('a6c8b2'),-.40);
      }
    }else if(art==='tissue'){
      if(/rolls|卷纸/.test(id+name)){
        for(const [x,y,z] of [[-.43,-.39,.31],[.43,-.39,.31],[-.43,-.39,-.43],[.43,-.39,-.43]]){
          lathe([[-.34,.38],[-.29,.405],[.30,.405],[.34,.38],[.34,.132],[.21,.117]],ivory,v(x,y,z),0,20,1,0,false);
          lathe([[.200,.128],[.202,.130]],rgb('9d7b58'),v(x,y,z),0,17);
        }
      }else{
        box(0,-.28,0,1.64,.68,1.08,pkg(.41));label(0,-.27,.542,1.22,.40);
        for(let j=0;j<3;j++)ell(-.20+j*.19,.20+j*.06,-.05,.33,.21,.034,ivory,-.32+j*.20);
      }
    }else if(art==='box'&&/toothpaste|牙膏/.test(id+name)){
      const r=-.90;
      lathe([[-1.06,.17,.12],[-.91,.17,.12],[-.88,.14,.10],[-.71,.22,.133],[.74,.32,.107],[.95,.34,.031],[1.02,.33,.028]],pkg(.56),v(0,0,0),r,24,.62);
      const c=local(v(0,0,.139),v(0,0,0),r);
      label(...c,.37,.98,r);
    }else if(art==='milk'){
      box(0,-.20,0,1.10,1.55,.75,pkg(.50));
      const A=v(-.55,.575,-.375),B=v(.55,.575,-.375),C=v(.55,.575,.375),D=v(-.55,.575,.375),E=v(-.55,1.00,0),F=v(.55,1.00,0);
      face([D,C,F,E],pkg(.72));face([B,A,E,F],pkg(.64));face([A,D,E],pkg(.54));face([C,B,F],pkg(.56));
      box(0,1.035,0,1.11,.075,.10,pkg(.62));label(0,-.17,.378,1.005,1.25);
    }else if(art==='carton'){
      // Rectangular aseptic soy carton; explicitly not the gabled fresh-milk carton.
      lathe([[-1,.38,.33],[-.96,.455,.38],[.91,.455,.38],[.958,.417,.365]],pkg(.51),v(0,0,0),0,24,.22);
      box(0,.965,0,.86,.09,.68,pkg(.51));
      lathe([[1.005,.113],[1.025,.144],[1.078,.144],[1.092,.130]],rgb('dfe3cf'),v(.18,0,.09),0,18);
      label(0,-.02,.385,.76,1.47);
    }else if(/ice-cream/.test(id)){
      const body=pkg(.52);
      lathe([[-.58,.59,.46],[-.54,.66,.51],[.28,.76,.59],[.37,.79,.63]],body,v(0,0,0),0,28,.44);
      lathe([[.33,.80,.64],[.39,.85,.68],[.48,.85,.68],[.52,.81,.65]],pkg(.31),v(0,0,0),0,28,.44);
      label(0,-.09,.600,1.05,.57);
      ell(0,.518,0,.56,.012,.36,pkg(.70),0,0,24);
    }else if(/cotton-swabs/.test(id)){
      // A reusable illustrative drum with a ring of visible white cotton tips.
      lathe([[-.69,.57,.55],[-.64,.60,.58],[.11,.60,.58],[.19,.58,.55]],pkg(.60),v(0,0,0),0,28);
      for(let j=0;j<17;j++){const a=j*TAU/17,x=.445*Math.cos(a),z=.425*Math.sin(a);box(x,.13,z,.035,.48,.035,rgb('cfac88'));ell(x,.39+.046*Math.sin(a*2),z,.048,.11,.048,ivory,0,0,10);}
      lathe([[.161,.58,.55],[.182,.63,.61],[.211,.63,.61],[.225,.58,.55],[.225,.53,.50],[.193,.52,.49]],pkg(.37),v(0,0,0),0,28,1,0,false);
      label(0,-.26,.584,.82,.56);
    }else if(art==='noodle'){
      lathe([[-.98,.32,.15],[-.91,.38,.19],[.83,.37,.19],[.91,.38,.13],[.98,.35,.10]],pkg(.56),v(0,0,0),-.15,20,.30);
      const c=local(v(0,-.62,.195),v(0,0,0),-.15);label(...c,.52,.50,-.15);
      for(let i=-7;i<=7;i++)box(i*.042,.355,.193,.018,.85,.016,rgb(i%3===0?'dab67d':'e8cd98'),-.15);
    }else if(art==='box'&&!/daytime-pads/.test(id)){
      let dims=/cheese/.test(id)?[1.33,1.12,.22]:/zip-food/.test(id)?[1.81,.68,.48]:/crackers/.test(id)?[1.56,1.02,.52]:[1.26,1.52,.44];
      const [w,h,d]=dims;
      box(0,0,0,w,h,d,pkg(.36));
      box(0,h*.475,0,w*.983,h*.063,d+.008,pkg(.62));
      label(0,.00,d/2+.006,w*.91,h*.77);
    }else if(art==='rice'||art==='bag'||/daytime-pads/.test(id)){
      const bigRice=art==='rice', film=/trash|nori/.test(id), wide=/dumplings|corn-kernels|pads/.test(id);
      const col=pkg(film?.095:wide?.40:.36);
      if(bigRice){
        lathe([[-1.03,.57,.29],[-.98,.67,.43],[-.65,.76,.59],[.20,.75,.56],[.63,.73,.46],[.86,.59,.23],[.91,.62,.12],[.96,.65,.12]],col,v(0,0,0),0,32,.36,.019);
        box(0,.968,0,1.22,.037,.215,pkg(.63));label(0,-.06,.564,1.01,1.25);
      }else if(wide){
        lathe([[-.70,.76,.20],[-.62,.87,.31],[-.23,.89,.44],[.22,.84,.42],[.58,.78,.23],[.65,.81,.105],[.71,.80,.093]],col,v(0,0,0),0,30,.31,.018);
        box(0,.707,0,1.49,.028,.196,pkg(.52));label(0,-.05,.433,1.13,.86);
      }else{
        lathe([[-.91,.46,.14],[-.85,.55,.27],[-.61,.62,.39],[-.10,.65,.47],[.56,.61,.39],[.83,.54,.19],[.94,.58,.102],[.976,.59,.092]],col,v(0,0,0),0,28,.37,film?.043:.018);
        for(const y of [-.865,.944])box(0,y,0,1.08,.061,.19,pkg(.52));
        label(0,.015,.473,.875,1.25);
      }
    }else if(art==='yogurt'){
      lathe([[-.65,.54],[-.58,.56],[.59,.78],[.65,.84],[.71,.86],[.75,.84]],pkg(.65),v(0,0,0),0,26);
      lathe([[.751,.83],[.774,.84],[.790,.84]],pkg(.3),v(0,0,0),0,26);
      label(0,.04,.748,.69,.62);
    }else if(['bottle','oil','sauce','soap','jar'].includes(art)){
      const jam=art==='jar', oil=art==='oil', pump=/handwash/.test(id), laundry=/laundry/.test(id), soap=art==='soap'&&!pump,
        tea=/oolong/.test(id), vinegar=/vinegar/.test(id);
      let shape, shell, cap, depth, labelW, labelH, labelY, exponent=.84, neckX=0, capY=1.02, capR=.17, capDepth=.16, capH=.16;
      if(jam){ shell=rgb('b38153');cap=rgb('934236');exponent=.90;shape=[[-.65,.58,.54],[-.61,.67,.60],[-.49,.69,.61],[.43,.68,.60],[.59,.58,.52],[.64,.58,.52]];depth=.615;labelW=.9;labelH=.72;labelY=-.03;capY=.65;capR=.65;capDepth=.57;capH=.19; }
      else if(oil){ shell=rgb('dbb747');cap=rgb('936428');exponent=.52;shape=[[-1,.41,.36],[-.93,.59,.43],[-.84,.62,.48],[-.68,.61,.47],[-.58,.56,.43],[-.49,.61,.475],[.45,.62,.47],[.70,.51,.42],[.89,.25,.23],[.97,.195,.18]];depth=.481;labelW=.88;labelH=.81;labelY=.04;capY=.965;capR=.24;capDepth=.22; }
      else if(pump){ shell=rgb('8bb3a2');cap=rgb('315f54');exponent=.55;shape=[[-.72,.38,.30],[-.65,.55,.41],[-.50,.61,.44],[.31,.60,.43],[.48,.40,.34],[.57,.19,.17],[.68,.15,.13]];depth=.448;labelW=.84;labelH=.64;labelY=-.07;capY=.66;capR=.193;capDepth=.175;capH=.155; }
      else if(laundry){ shell=rgb('a1bfca');cap=rgb('496d84');exponent=.43;shape=[[-1.00,.56,.38],[-.91,.69,.47],[-.62,.72,.50],[.38,.68,.47,null,-.06],[.57,.50,.41,null,-.13],[.75,.32,.31,null,-.25],[.84,.25,.21,null,-.34]];depth=.505;labelW=.87;labelH=.81;labelY=-.31;capY=.84;capR=.292;capDepth=.238;capH=.30;neckX=-.34; }
      else if(soap){ shell=rgb('e5c85b');cap=rgb('638543');exponent=.56;shape=[[-1.00,.34,.255],[-.93,.57,.323],[-.68,.62,.37],[-.28,.59,.34],[.20,.46,.28],[.58,.36,.236],[.76,.23,.183],[.88,.162,.141]];depth=.373;labelW=.76;labelH=.74;labelY=-.36;capY=.87;capR=.193;capDepth=.166;capH=.21; }
      else if(tea){ shell=rgb(closeup?'9c5832':'8c7246');cap=rgb(closeup?'373c36':'5e743e');exponent=closeup?.76:.41;shape=[[-1.04,.38,.35],[-.98,.47,.45],[-.85,.48,.456],[-.81,.437,.41],[-.75,.48,.453],[-.38,.47,.446],[.44,.48,.451],[.62,.40,.37],[.80,.22,.207],[.94,.17,.16]];depth=.46;labelW=.70;labelH=.84;labelY=-.08;capY=.93;capR=.184;capDepth=.176;capH=.21; }
      else if(vinegar){ shell=rgb('6c4a3b');cap=rgb('ead4a2');shape=[[-1.10,.29,.283],[-1.03,.40,.36],[-.85,.415,.37],[.42,.418,.37],[.61,.333,.30],[.72,.245,.223],[.84,.125,.124],[1.03,.108,.105]];depth=.373;labelW=.56;labelH=.79;labelY=-.20;capY=1.019;capR=.143;capDepth=.14;capH=.22; }
      else { shell=rgb('604038');cap=rgb('b53037');exponent=.86;shape=[[-1.02,.27,.28],[-.94,.385,.35],[-.68,.401,.363],[.34,.405,.37],[.56,.319,.29],[.70,.207,.188],[.87,.143,.132]];depth=.371;labelW=.59;labelH=.76;labelY=-.17;capY=.865;capR=.184;capDepth=.170;capH=.30; }
      lathe(shape,shell,v(0,0,0),0,36,exponent);
      const capRows=[[capY,capR*.89,capDepth*.89],[capY+.033,capR,capDepth],[capY+capH-.027,capR,capDepth],[capY+capH,capR*.91,capDepth*.91]];
      lathe(capRows,cap,v(neckX,0,0),0,28,.89,.016);
      if(pump){box(.148,.874,0,.56,.100,.166,cap);box(.365,.832,0,.126,.082,.164,cap);}
      if(laundry){
        // Oval external grip relief, no deceptive cut-through.
        ell(.372,.42,.401,.160,.26,.058,rgb('779aaa'),-.28,0,20);
        ell(.375,.437,.445,.085,.163,.022,rgb('5c8192'),-.28,0,20);
      }
      label(0,labelY,depth,labelW,labelH);
    }else{
      box(0,0,0,1.37,1.62,.56,pkg(.33));label(0,0,.282,1.16,1.28);
    }
    return faces;
  }

  function mount(stage,product,textureURL,opts={}) {
    if(!stage || !product) return null;
    const doc=stage.ownerDocument||document, win=doc.defaultView||window;
    const canvas=doc.createElement('canvas');
    let ctx;
    try{ctx=canvas.getContext('2d',{alpha:!!opts.held});}catch{return null;}
    if(!ctx) return null;
    const name=String(product.name||'商品'), faces=build(product,!opts.held);
    const bakery=!opts.held&&bakeryCloseups.has(product.id);
    const withinStudio=!opts.held&&['red-fuji-apples','unsweetened-oolong'].includes(product.id);
    const vertices=withinStudio?[...new Map(faces.flatMap(f=>f.points).map(q=>[q.join(','),q])).values()]:[];
    canvas.className='turntable-canvas supermarket-inspect-canvas';
    canvas.tabIndex=0;canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label',name+' · 立体示意，方向键旋转，加减键缩放，Home复位');
    canvas.dataset.sku=String(product.id||'');
    canvas.textContent=name+'立体检视示意';
    stage.append(canvas);
    const listeners=[], pointers=new Map();
    const on=(type,fn,options)=>{canvas.addEventListener(type,fn,options);listeners.push([type,fn,options]);};
    const phone=!!win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const sealed=/^range-/.test(String(product.id||''));
    const view={
      apple:[-.42,.48],fruit:[-.54,.51],vegetable:[-.54,.43],egg:[-.64,.53],bread:[-.63,.46],pastry:[-.55,.58],
      meat:[-.57,.61],seafood:[-.58,.62],milk:[-.61,.34],carton:[-.61,.37],rice:[-.55,.35],bag:[-.53,.40],
      yogurt:[-.63,.51],jar:[-.53,.46],box:[-.58,.42],tissue:[-.59,.48],toothbrush:[-.32,.43],bottle:[-.49,.36],oil:[-.55,.39],sauce:[-.43,.33],soap:[-.54,.36]
    }[product.art]||[-.48,.34];
    const rangeView=({
      'range-glow-launcher':[-.43,.67],
      'range-starbridge-c1':[-.32,.31],
      'range-windwatch-s2':[-.33,.34],
      'range-grayridge-r1':[-.22,.36]
    })[product.id]||[-.40,.69];
    // Screen-art registration only. Align the closed props to the SVG palm in CSS units.
    const heldPose=opts.held?({
      'range-glow-launcher':{yaw:-.35,pitch:.64,fit:.81,anchor:[.635,-.03,.335],target:[.70,.69],mirror:1,shade:18},
      'range-starbridge-c1':{yaw:-.47,pitch:.34,fit:.80,anchor:[-.47,-.39,.24],target:[.70,.69],mirror:-1,shade:15},
      'range-windwatch-s2':{yaw:-.53,pitch:.32,fit:.80,anchor:[-.48,-.41,.237],target:[.70,.695],mirror:-1,shade:15},
      'range-grayridge-r1':{yaw:-.42,pitch:.26,fit:.75,anchor:[-.51,-.04,.165],target:[.74,.72],mirror:-1,shade:17}
    })[product.id]:null;
    const startX=heldPose?.yaw??(opts.held?-.57:sealed?rangeView[0]:view[0]),startY=heldPose?.pitch??(opts.held?.30:sealed?rangeView[1]:view[1]);
    let yaw=startX,pitch=startY,scale=1,rotation=false,closed=false,frame=0,prev=0,resize=null;
    let art=null,studio=null,portrait=null;
    // Keep the original canvas and input handlers. A slow load, a closed
    // dialog or unsupported WebGL must never break the existing 2D preview.
    if(sealed){
      canvas.dataset.surface='illustration';
      import('/three-walk/sport-view.js?v=pad1').then(module=>{
        if(closed||!stage.contains(canvas))return;
        if(opts.held&&opts.world)studio=module.createHandView(product.id,opts.world,drawSoon);
        else if(opts.held)portrait=module.sportPortrait(product.id,'legacy');
        else studio=module.createSportView(product.id);
        drawSoon();
      }).catch(()=>{ /* Existing canvas illustration remains active. */ });
    }
    // Allow only the current application's artwork or an inline image, never a third-party fetch.
    if(textureURL&&(!sealed||!faces.length))try{
      const u=new URL(textureURL,doc.baseURI);
      if((u.origin===win.location.origin&&/^https?:$/.test(u.protocol))||
        /^data:image\/(?:svg\+xml|png|webp|jpeg)[;,]/i.test(String(textureURL))||
        (u.protocol==='file:'&&win.location.protocol==='file:')){
        art=new win.Image();art.decoding='async';art.onload=()=>drawSoon();art.onerror=()=>{art=null;drawSoon();};art.src=u.href;
      }
    }catch{}
    function transformBuilder(){
      const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch);
      return (p)=>{
        const x=a*p[0]+b*p[2],z=-b*p[0]+a*p[2];
        return v(x,c*p[1]-d*z,d*p[1]+c*z);
      };
    }
    function path(q) {
      ctx.beginPath();ctx.moveTo(q[0][0],q[0][1]);for(const [x,y] of q.slice(1))ctx.lineTo(x,y);ctx.closePath();
    }
    function text(tr,w,h,s,size,y,color){
      tr.fillStyle=color;tr.font='600 '+size+'px system-ui,sans-serif';
      tr.textAlign='center';tr.textBaseline='middle';tr.fillText(s,w/2,y,h);
    }
    function labelFace(f,p,W,H,s) {
      const [a,b,c,d]=p;
      const width=160,height=142, ax=(b[0]-a[0])/width,ay=(b[1]-a[1])/width,bx=(a[0]-d[0])/height,by=(a[1]-d[1])/height;
      if(Math.abs(ax*by-ay*bx)<.001)return;
      ctx.save();path(p);ctx.clip();ctx.transform(ax,ay,bx,by,d[0],d[1]);
      if(sealed){
        ctx.fillStyle='rgba(255,249,230,.95)';ctx.fillRect(0,0,175,160);
        ctx.fillStyle='rgba(30,81,60,.12)';ctx.fillRect(0,0,160,21);
        if(art?.complete && art.naturalWidth){
          const k=Math.min(92/art.naturalWidth,78/art.naturalHeight), w=art.naturalWidth*k,h=art.naturalHeight*k;
          ctx.drawImage(art,80-w/2,52-h/2,w,h);
        }else{
          ctx.fillStyle='rgba(39,91,64,.14)';ctx.beginPath();ctx.arc(80,54,24,0,TAU);ctx.fill();
          text(ctx,width,width,'喜乐',18,52,'#346851');
        }
        text(ctx,width,149,name,17,108,'#153a2d');text(ctx,width,145,'XILE · MARKET',9,130,'#587561');ctx.restore();return;
      }
      const ink='rgb('+f.c.map(k=>Math.round(k*.62)).join(',')+')', stripe='rgb('+f.c.join(',')+')';
      const paper=ctx.createLinearGradient(0,0,160,137);paper.addColorStop(0,'#fffaf0');paper.addColorStop(1,'#ece4d4');
      ctx.fillStyle=paper;ctx.fillRect(0,0,175,160);
      ctx.fillStyle=stripe;ctx.fillRect(0,0,160,19);ctx.fillRect(0,121,160,26);
      text(ctx,width,141,'喜乐 · 商品系列',10,11,'#fffaf0');
      if(f.tag==='back-label'){
        text(ctx,width,141,name,16,40,ink);
        text(ctx,width,141,String(product.category||'喜乐超市'),12,66,ink);
        text(ctx,width,141,'站内虚拟商品 · 立体示意',10,92,ink);
        text(ctx,width,140,'XILE MARKET',9,132,'#fffaf0');ctx.restore();return;
      }
      if(art?.complete && art.naturalWidth){
        const k=Math.min(126/art.naturalWidth,73/art.naturalHeight);
        const w=art.naturalWidth*k,h=art.naturalHeight*k;
        ctx.drawImage(art,80-w/2,60-h/2,w,h);
      }else{
        ctx.fillStyle='rgba(39,91,64,.14)';ctx.beginPath();ctx.arc(80,54,24,0,TAU);ctx.fill();
        text(ctx,width,width,'喜乐',18,52,'#346851');
      }
      text(ctx,width,149,name,17,109,ink);
      text(ctx,width,145,'XILE · MARKET',9,133,'#fffaf0');
      ctx.restore();
    }
    const studioFinish=sealed?{
      satin:{stops:[1.12,1.04,.97,.90],warm:[1,0,-2],grain:13},
      ceramic:{stops:[1.10,1.04,.99,.93],warm:[3,2,-1],grain:9},
      lacquer:{stops:[1.15,1.08,.97,.90],warm:[4,1,-2],grain:17},
      aqua:{stops:[1.14,1.06,.97,.86],warm:[-2,2,3],grain:10},
      enamel:{stops:[1.08,1.035,.98,.94],warm:[0,1,1],grain:5},
      metal:{stops:[1.20,1.10,.96,.78],warm:[6,7,8],grain:4},
      rubber:{stops:[.94,.90,.84,.76],warm:[-2,-1,0],grain:22}
    }:null;
    const studioGrain=studioFinish?new Map():null;
    function finishPattern(name,kind){
      if(studioGrain.has(name))return studioGrain.get(name);
      const tile=doc.createElement('canvas');tile.width=tile.height=40;
      const c=tile.getContext('2d');if(!c||typeof c.createImageData!=='function')return null;
      const pixels=c.createImageData(40,40), a=pixels.data;
      let seed=hash(canvas.dataset.sku+name);
      for(let y=0;y<40;y++)for(let x=0;x<40;x++){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        const p=(y*40+x)*4, wave=name==='lacquer'?Math.sin((y+.37*Math.sin(x*.28+y*.31))*2.15)*.25:0;
        const val=(seed>>>24)/255-.5+wave;
        const ink=val>0?255:12;
        a[p]=a[p+1]=a[p+2]=ink;
        a[p+3]=Math.round(Math.abs(val)*kind.grain*2.45);
      }
      c.putImageData(pixels,0,0);
      const pattern=ctx.createPattern(tile,'repeat');studioGrain.set(name,pattern);return pattern;
    }
    function castStudioShadow(paint,w,h,s){
      let x0=w,x1=0,y1=0,baseX=w/2;
      for(const [,f,xy] of paint){
        if(f.tag==='label')continue;
        for(const [x,y] of xy){
          x0=Math.min(x0,x);x1=Math.max(x1,x);
          if(y>y1){y1=y;baseX=x;}
        }
      }
      if(x1<=x0||y1<=0)return;
      const width=Math.min(w*.43,Math.max(14,(x1-x0)*.40));
      const x=Math.min(w-3,Math.max(3,baseX*.54+(x0+x1)*.23));
      const y=Math.min(h*.93,y1+Math.max(2,s*.028));
      const shadow=(cx,cy,sx,sy,first,middle)=>{
        ctx.save();ctx.translate(cx,cy);ctx.scale(sx,sy);
        const g=ctx.createRadialGradient(0,0,.025,0,0,1);
        g.addColorStop(0,first);g.addColorStop(.37,middle);g.addColorStop(1,'rgba(34,51,48,0)');
        ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
      };
      shadow(x+width*.074,y+1,width,Math.max(3.6,width*.119),'rgba(37,52,49,.23)','rgba(39,58,56,.15)');
      shadow(x-width*.055,y-.3,width*.49,Math.max(2.5,width*.051),'rgba(24,39,38,.28)','rgba(36,53,50,.15)');
    }
    const bakeryTiles=new Map();
    function bakeSurface(f,xy,rot,screen){
      if(!f.uv||typeof ctx.transform!=='function')return;
      let tile=bakeryTiles.get(f.tag);
      if(!tile){
        tile=doc.createElement('canvas');tile.width=tile.height=132;
        const tc=tile.getContext('2d');if(!tc||typeof tc.ellipse!=='function')return;
        if(f.tag==='bake:sponge'){
          for(let i=0;i<216;i++){
            const x=bakeNoise(i*19+198)*132,y=bakeNoise(i*43+185)*132,r=.40+bakeNoise(i*193+18)*1.69;
            tc.fillStyle=i%5===0?'#fff7ce9b':'#8b5e386f';
            tc.beginPath();tc.ellipse(x,y,r,r*(.44+.46*bakeNoise(i*187+3)),bakeNoise(i*29+321)*PI,0,TAU);tc.fill();
          }
        }else{
          const shine=tc.createRadialGradient(37,34,5,62,57,89);
          shine.addColorStop(0,'#fff8b69f');shine.addColorStop(.43,'#ffec8a45');shine.addColorStop(1,'#af691a6b');
          tc.fillStyle=shine;tc.fillRect(0,0,132,132);
          for(const [n,[x,y,s]] of [[47,48,22],[84,81,17],[33,88,11],[91,44,11],[66,101,7]].entries()){
            const g=tc.createRadialGradient(x-2,y-2,1,x,y,s);
            g.addColorStop(0,n%2?'#6b321db4':'#783719a5');g.addColorStop(.64,'#b45d2e72');g.addColorStop(1,'#c7783b09');
            tc.beginPath();
            for(let j=0;j<23;j++){
              const a=TAU*j/23,r=s*(.76+.21*bakeNoise(n*497+j*57));
              const xx=x+r*Math.cos(a), yy=y+r*.77*Math.sin(a);j?tc.lineTo(xx,yy):tc.moveTo(xx,yy);
            }
            tc.closePath();tc.fillStyle=g;tc.fill();
          }
          for(let i=0;i<140;i++){
            const x=bakeNoise(i*11+765)*132,y=bakeNoise(i*107+201)*132,r=.18+bakeNoise(i*157+211)*.68;
            tc.fillStyle=i%2?'#b6783e33':'#fff3be9e';
            tc.beginPath();tc.ellipse(x,y,r,r*.81,0,0,TAU);tc.fill();
          }
        }
        bakeryTiles.set(f.tag,tile);
      }
      const [a,b,c]=f.uv.map(n=>screen(rot(n))),ax=(b[0]-a[0])/132,ay=(b[1]-a[1])/132,bx=(c[0]-a[0])/132,by=(c[1]-a[1])/132;
      if(Math.abs(ax*by-ay*bx)<.001)return;
      ctx.save();path(xy);ctx.clip();ctx.transform(ax,ay,bx,by,a[0],a[1]);ctx.globalAlpha=f.tag==='bake:custard'?.96:.72;
      ctx.drawImage(tile,0,0);ctx.restore();
    }
    function render(time){
      frame=0;if(closed)return;
      if(rotation){
        if(prev && !pointers.size)yaw=(yaw+Math.min(48,time-prev)*(phone?.00021:.00062))%TAU;
        prev=time;
      }
      const w=canvas.clientWidth||stage.clientWidth||320,h=canvas.clientHeight||270;
      // The small hand canvas is scaled by the parent SVG.
      const dpr=sealed&&opts.held?2:Math.min(2,win.devicePixelRatio||1);
      if(canvas.width!==Math.round(w*dpr))canvas.width=Math.round(w*dpr);
      if(canvas.height!==Math.round(h*dpr))canvas.height=Math.round(h*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
      if(studio||portrait){
        try{
          if(portrait){
            ctx.clearRect(0,0,w,h);
            ctx.drawImage(portrait,0,0,w,h);
          }else studio.draw(ctx,w,h,yaw,pitch,scale);
          canvas.dataset.surface='three';
          if(rotation)drawSoon();
          return;
        }catch{
          studio?.destroy();studio=portrait=null;
          canvas.dataset.surface='illustration';
        }
      }
      const bg=ctx.createLinearGradient(0,0,w,h);
      bg.addColorStop(0,sealed?'#f3f6f4':'#f9f7ee');bg.addColorStop(.62,sealed?'#e1e9eb':'#eae8dc');bg.addColorStop(1,sealed?'#d0dbde':'#d9ded4');
      if(opts.held)ctx.clearRect(0,0,w,h);else{ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);}
      if(sealed&&!faces.length&&art?.naturalWidth){
        const factor=Math.min(w*.95/art.naturalWidth,h*.89/art.naturalHeight)*scale;
        const aw=art.naturalWidth*factor,ah=art.naturalHeight*factor;
        ctx.drawImage(art,(w-aw)/2,(h-ah)/2,aw,ah);
        canvas.dataset.surface='catalog';
        return;
      }
      const bakeryFit=bakery?(product.id==='butter-croissants'?.862:product.id==='portuguese-egg-tarts'?.894:.956):1;
      const fit=heldPose?.fit||(!opts.held&&product.id==='range-grayridge-r1'?.875:bakeryFit);
      let s=Math.min(w*(sealed?.339:.367),h*(sealed?.364:.359))*scale*fit;
      const rot=transformBuilder(),mirror=heldPose?.mirror||1;
      const basis=heldPose?rot(heldPose.anchor):null, weight=basis?s*5.3/(5.3-basis[2]):0;
      let centerX=basis?w*heldPose.target[0]-basis[0]*weight*mirror:w/2;
      let offset=basis?h*heldPose.target[1]+basis[1]*weight:h*(sealed?.485:.482);
      if(withinStudio){
        let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
        for(const q of vertices){
          const [x,y,z]=rot(q),k=5.3/(5.3-z);
          x0=Math.min(x0,x*k);x1=Math.max(x1,x*k);
          y0=Math.min(y0,y*k);y1=Math.max(y1,y*k);
        }
        const top=Math.min(30,h*.18),bottom=h-Math.min(15,h*.10),xPad=Math.min(16,w*.10);
        // Deep zoom reaches a view-dependent maximum, not an accidental hard viewport crop.
        const limit=Math.min((w-2*xPad)/Math.max(.01,x1-x0),(bottom-top)/Math.max(.01,y1-y0));
        const room=product.id==='red-fuji-apples'?Math.min(1,.80*scale):1;
        s=Math.min(s,limit*room);
        centerX=w/2-(x0+x1)*s*.5;
        offset=(top+bottom)*.5+(y0+y1)*s*.5;
      }
      const shadowX=Math.min(w*.23,s*.72),shadowY=Math.max(6,shadowX*.205),shadowCenter=Math.min(h*.85,offset+s*.96);
      const shadow=ctx.createRadialGradient(0,0,.05,0,0,1);
      shadow.addColorStop(0,sealed?'rgba(44,59,43,.23)':'rgba(43,42,34,.32)');shadow.addColorStop(1,'rgba(44,59,43,0)');
      ctx.save();ctx.translate(w/2,shadowCenter);ctx.scale(shadowX,shadowY);
      if(!opts.held&&!sealed&&!bakery){ctx.fillStyle=shadow;ctx.fillRect(-1,-1,2,2);}ctx.restore();
      const paint=[], light=unit(sealed?v(-.48,.63,.68):v(-.52,.55,.65)), fill=unit(v(.72,.14,.59)), gloss=unit(v(-.18,.29,.94));
      const screen=p=>{
        const pScale=s*5.3/(5.3-p[2]);
        return [centerX+mirror*p[0]*pScale,offset-p[1]*pScale];
      };
      for(const f of faces){
        const n=rot(f.n), pp=f.points.map(rot);
        const avg=pp.reduce((s,p)=>s.map((n,i)=>n+p[i]/pp.length),v(0,0,0));
        if(dot(n,vec(v(0,0,5.3),avg))<=0)continue;
        const xy=pp.map(screen);
        paint.push([avg[2],f,xy,n]);
      }
      paint.sort((a,b)=>a[0]-b[0]);
      if((sealed||bakery)&&!opts.held)castStudioShadow(paint,w,h,s);
      for(const [,f,xy,n] of paint){
        if(f.tag==='label'||f.tag==='back-label'){labelFace(f,xy,w,h,s);continue;}
        if(f.tag==='plastic-wrap'||f.tag==='plastic-seal'){
          ctx.save();path(xy);ctx.fillStyle=f.tag==='plastic-seal'?'rgba(218,243,236,.24)':'rgba(218,243,236,.125)';ctx.strokeStyle='rgba(219,250,240,.73)';
          ctx.lineWidth=1.45;ctx.fill();ctx.stroke();ctx.restore();continue;
        }
        const lum=sealed?clamp(.63+Math.max(0,dot(n,light))*.47+Math.max(0,dot(n,fill))*.11,.58,1.14):clamp(.58+Math.max(0,dot(n,light))*.54+Math.max(0,dot(n,fill))*.115,.56,1.14);
        const material=studioFinish&&f.tag?.startsWith('finish:')?f.tag.slice(7):null;
        const kind=material?studioFinish[material]:null;
        const spec=Math.max(0,dot(n,gloss));
        const sheen=Math.pow(spec,15)*(sealed?(product.id==='range-glow-launcher'?14:2):f.tag==='bake:glaze'?20:['apple','oil','bottle','jar','sauce','soap'].includes(product.art)?22:8);
        const bounce=material?Math.max(0,-n[1])*4.7:0;
        const rim=material==='rim'?Math.max(0,dot(n,fill))*(1-Math.abs(n[2]))*8+Math.pow(spec,9)*9:0;
        const tintAt=(gain,warm)=>'rgb('+f.c.map((i,j)=>clamp(Math.round(i*lum*gain+5+sheen*(j===2?.76:1)+rim*(j===0?.77:1)+bounce*(j===0?1:j===1?.90:.55)+(warm?.[j]||0)),0,255)).join(',')+')';
        let coat=tintAt(1), grain=null;
        if(kind&&xy.length>2){
          let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
          for(const [x,y] of xy){left=Math.min(x,left);right=Math.max(x,right);top=Math.min(y,top);bottom=Math.max(y,bottom);}
          const width=right-left,height=bottom-top;
          if(width*height>88&&height>=4){
            const g=ctx.createLinearGradient(left+width*.21,top,left+width*.63,bottom);
            for(const [i,t] of [0,.28,.62,1].entries())g.addColorStop(t,tintAt(kind.stops[i],kind.warm));
            coat=g;
            if(width*height>600)grain=finishPattern(material,kind);
          }
        }
        path(xy);ctx.fillStyle=coat;ctx.fill();ctx.strokeStyle=coat;ctx.lineWidth=.52;ctx.stroke();
        if(grain){ctx.save();ctx.globalAlpha=.35;ctx.fillStyle=grain;ctx.fill();ctx.restore();}
        if(bakery&&f.uv)bakeSurface(f,xy,rot,screen);
      }
      if(heldPose){
        const x=w*heldPose.target[0]+1,y=h*heldPose.target[1]-2,r=heldPose.shade;
        const g=ctx.createRadialGradient(x,y,1,x,y,r);
        g.addColorStop(0,'rgba(44,28,25,.31)');g.addColorStop(.49,'rgba(45,32,27,.17)');g.addColorStop(1,'rgba(42,36,31,0)');
        ctx.save();ctx.globalCompositeOperation='source-atop';ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);ctx.restore();
      }
      ctx.font='600 11px system-ui,sans-serif';ctx.textBaseline='alphabetic';
      ctx.textAlign='left';ctx.fillStyle='#416752';if(!opts.held)ctx.fillText(sealed?'星光靶场 · 虚拟街机道具':'喜乐超市 · 商品立体示意',13,23,Math.max(90,w-94));
      if(!opts.held&&art?.complete && art.naturalWidth){
        const size=Math.min(47,w*.14);
        ctx.fillStyle='rgba(255,252,236,.87)';ctx.fillRect(w-size-13,10,size,size);
        const k=Math.min((size-4)/art.naturalWidth,(size-4)/art.naturalHeight);
        const iw=art.naturalWidth*k,ih=art.naturalHeight*k;
        ctx.drawImage(art,w-size-13+(size-iw)/2,10+(size-ih)/2,iw,ih);
      }
      if(rotation)drawSoon();
    }
    function drawSoon(){if(!frame&&!closed)frame=win.requestAnimationFrame(render);}
    function step(dx,dy){yaw=(yaw+(Number.isFinite(dx)?dx:0))%TAU;pitch=clamp(pitch+(Number.isFinite(dy)?dy:0),-1.24,1.24);drawSoon();}
    function zoom(factor){if(Number.isFinite(factor)&&factor>0){scale=clamp(scale*factor,.64,1.65);drawSoon();}}
    function reset(){yaw=startX;pitch=startY;scale=1;drawSoon();}
    function spin(on){rotation=!!on;prev=0;drawSoon();}
    function pairDistance(){
      if(pointers.size!==2)return 0;
      const [a,b]=pointers.values();return Math.hypot(a[0]-b[0],a[1]-b[1]);
    }
    on('pointerdown',event=>{
      if(event.pointerType==='mouse'&&event.button!==0)return;
      if(pointers.size>=2)return;
      pointers.set(event.pointerId,[event.clientX,event.clientY]);
      canvas.setPointerCapture?.(event.pointerId);
      try{canvas.focus({preventScroll:true});}catch{canvas.focus();}
    });
    on('pointermove',event=>{
      const previous=pointers.get(event.pointerId);
      if(!previous)return;
      const wasPair=pairDistance();
      pointers.set(event.pointerId,[event.clientX,event.clientY]);
      if(pointers.size===2){const next=pairDistance();if(wasPair>5&&next>5)zoom(next/wasPair);}
      else step((event.clientX-previous[0])*.009,(event.clientY-previous[1])*.009);
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])on(type,event=>pointers.delete(event.pointerId));
    on('wheel',event=>{event.preventDefault();zoom(Math.exp(-clamp(event.deltaY*(event.deltaMode===1?15:1),-140,140)*.0021));},{passive:false});
    on('keydown',event=>{
      const k=event.key, dirs={ArrowLeft:[-.21,0],ArrowRight:[.21,0],ArrowUp:[0,.21],ArrowDown:[0,-.21]};
      if(Object.prototype.hasOwnProperty.call(dirs,k))step(...dirs[k]);
      else if(k==='+'||k==='=')zoom(1.15);
      else if(k==='-'||k==='_')zoom(.87);
      else if(k==='Home')reset();
      else return;
      event.preventDefault();
    });
    if(win.ResizeObserver){resize=new win.ResizeObserver(drawSoon);resize.observe(canvas);}
    else win.addEventListener('resize',drawSoon);
    drawSoon();
    return {destroy(){
      if(closed)return;
      closed=true;rotation=false;
      studio?.destroy();studio=portrait=null;
      if(frame)win.cancelAnimationFrame(frame);
      resize?.disconnect();win.removeEventListener('resize',drawSoon);
      for(const [t,f,o] of listeners)canvas.removeEventListener(t,f,o);
      if(art){art.onload=null;art.onerror=null;}
      pointers.clear();canvas.remove();
    },step,zoom,reset,spin,motion:opts.world?()=>studio?.motion?.():null};
  }
  window.XileMarketInspect=Object.freeze({mount,build});
})();
