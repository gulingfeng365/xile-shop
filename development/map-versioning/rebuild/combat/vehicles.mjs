import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {automobile} from '../../../../site/city2d-vehicles.js';
import {armoredVehicles} from '../../../../site/city2d-gear-catalog.js';
import {drawAmmoPack} from '../../../../site/city2d-rebuild-weapon-detail.js';
import {catalogItem} from '../../../../site/city2d-gear-catalog.js';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
function sheet(m,name){
 const canvas=createCanvas(1040*m,1090*m),c=canvas.getContext('2d');
 c.scale(m,m);
 const fill=(x,y,w,h,k)=>{c.fillStyle=k;c.fillRect(x,y,w,h)};
 const label=(x,y,n,value,k)=>{c.fillStyle=k;c.font='bold '+n+'px "Noto Sans CJK SC"';c.fillText(value,x,y)};
 fill(0,0,1040,1090,'#e8e6df');fill(0,0,1040,82,'#143631');
 label(22,52,26,'装甲车辆  /  炮弹','#fffbef');label(773,48,16,'喜乐 · 全国版    六款载具','#f4c783');
 for(const [i,q] of Object.values(armoredVehicles).entries()){
  const y=99+136*i;
  fill(20,y,1000,128,'#fffdf6');
  label(42,y+54,18,q.name,'#133b37');label(42,y+82,14,q.ammo??'无主炮',q.ammo?'#ad662b':'#54716e');
  for(const [k,a] of [-.21,1.07,2.58].entries()){
   c.save();c.translate(355+k*255,y+72);c.scale(k===1?1.01:1.24,k===1?1.01:1.24);
   automobile(c,0,0,a,'#70805d',false,q.garageStyle,{spin:k*.45,turretYaw:k===0?a:k===1?.19:2.5,cannonAge:k===1?195:1500});
   c.restore();
  }
 }
 for(const [i,id] of ['ammo-125mm','ammo-120mm','ammo-40mm','ammo-rpg'].entries()){
  const x=20+252*i;
  const q=catalogItem(id);
  fill(x,924,244,145,'#fffdf6');label(x+16,952,16,q.name,'#163431');
  label(x+16,1051,13,'每份 '+q.pack+' 发','#5a766c');
  c.save();c.translate(x+23,1003);c.scale(2.3,2.3);drawAmmoPack(c,q);c.restore();
 }
 writeFileSync(join(process.argv[2],name+'.png'),canvas.toBuffer('image/png'));
}
sheet(1,'装甲车辆预览');sheet(2,'装甲车辆与独立弹药');
