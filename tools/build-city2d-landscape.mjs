// Compile existing XL-KM-SE-1 terrain records (not guessed city industries).
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const terrain=JSON.parse(readFileSync(new URL('../design/world/terrain.json',import.meta.url)));
const rows=172,columns=183;
const cells=Buffer.alloc(rows*columns); // empty land and sea are not extrapolated
const kinds=['coastal','wetland','alluvial','woodland','conifer','highland','alpine','arid'];
const crops=['牧场','小麦','玉米','油菜','茶园梯田','果园','葡萄园','水田'];
function landscape({landform,habitat,elevationM}){
 if(landform==='冰川积雪')return 'alpine';
 if(landform==='荒漠')return 'arid';
 if(landform==='海岸')return 'coastal';
 if(habitat==='湿地'||habitat==='水生')return 'wetland';
 if(landform==='冲积平原')return 'alluvial';
 if(habitat==='高山草甸'||landform==='高山'&&elevationM>=2200)return 'highland';
 if(habitat==='针叶林')return 'conifer';
 return 'woodland';
}
for(const row of terrain){
 const {x,y,crop}=row,which=landscape(row),a=kinds.indexOf(which),b=crops.indexOf(crop);
 assert.ok(Number.isInteger(x)&&Number.isInteger(y)&&x%4===2&&y%4===2&&x>=0&&y>=0&&x/4<columns&&y/4<rows);
 const i=Math.floor(y/4)*columns+Math.floor(x/4);
 assert.ok(a>=0&&b>=0&&!cells[i],'unknown source class or duplicate cell');
 cells[i]=1+a*crops.length+b;
}
const heading="// Generated from design/world/terrain.json by tools/build-city2d-landscape.mjs. Frame XL-KM-SE-1.\n";
const file=new URL('../site/city2d-landscape.js',import.meta.url);
const chunks=cells.toString('base64').match(/.{1,120}/g).map(s=>JSON.stringify(s)).join('+\n');
const lookup=`
const scene=Array.from({length:kinds.length*crops.length},(_,i)=>Object.freeze({
 kind:kinds[Math.floor(i/crops.length)],crop:crops[i%crops.length]}));
export function assignedLandscape(xKm,yKm){
 if(!Number.isFinite(xKm)||!Number.isFinite(yKm)||xKm<0||yKm<0)return null;
 const x=Math.floor(xKm/4),y=Math.floor(yKm/4);
 if(x>=columns||y>=rows)return null;
 return scene[grid.charCodeAt(y*columns+x)-1]??null;
}
`;
const source=heading+`const columns=${columns},rows=${rows},kinds=${JSON.stringify(kinds)},crops=${JSON.stringify(crops)};\nconst grid=atob(\n${chunks});\n`+lookup;
if(process.argv[2]==='--check')assert.equal(readFileSync(file,'utf8'),source,'regenerate the terrain projection');
else writeFileSync(file,source);
