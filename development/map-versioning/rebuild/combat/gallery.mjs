// Render the same Canvas paths used in play. The optional preview is also
// drawn from source at its own scale, so missing details are easy to catch.
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {firearms,catalogItem} from '../../../../site/city2d-gear-catalog.js';
import {illustratedModels} from '../../../../site/city2d-rebuild-weapon-detail.js';
import {drawCatalogWeapon} from '../../../../site/city2d-weapon-art.js';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
const root=process.argv[2];if(!root)throw Error('output directory required');
mkdirSync(root,{recursive:true});
const ids=Object.keys(illustratedModels);
assert.deepEqual(ids.slice().sort(),Object.keys(firearms).sort());
function draw(name,scale,rows=14){
 const w=1140,h=140+rows*154;
 const canvas=createCanvas(Math.round(w*scale),Math.round(h*scale)),c=canvas.getContext('2d');
 c.scale(scale,scale);
 const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 const label=(x,y,size,str,color,weight=500)=>{
  c.font=weight+' '+size+'px "Noto Sans CJK SC"';c.fillStyle=color;c.fillText(str,x,y)
 };
 box(0,0,w,h,'#eceae3');box(0,0,w,91,'#143631');
 label(30,56,30,'第三人称装备图鉴','#fff8e8',700);
 label(872,50,16,'喜乐 · 全国版     /     42 款','#f4c483',700);
 box(30,89,w-60,4,'#ce894e');
 for(let i=0;i<3*rows;i++){
  const id=ids[i],p=illustratedModels[id],spec=catalogItem(id),x=28+i%3*365,y=112+Math.floor(i/3)*154;
  box(x,y,354,144,'#fffcf4');
  box(x+13,y+12,3,14,p.wood?'#9b5537':'#4d8c80');
  label(x+24,y+26,15,spec.name,'#152f30',700);
  label(x+267,y+26,12,spec.category,'#506f6d');
  c.save();
  const s=Math.min(3.5,295/(p.back+p.nose)),left=x+177-(p.nose-p.back)*s*.5;
  c.translate(left,y+81);c.scale(s/.94,s/.94);
  drawCatalogWeapon(c,{model:id},{preview:true});c.restore();
 }
 label(30,h-15,12,'按游戏内模型绘制   /   展示比例随模型调整','#506d67');
 writeFileSync(join(root,name+'.png'),canvas.toBuffer('image/png'));
}
draw('第三人称装备图鉴',2);draw('图鉴-局部',1,4);draw('图鉴-总览',.82);
console.log('illustrated models',ids.length);

