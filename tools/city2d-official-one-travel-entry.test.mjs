import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../site/'+p,import.meta.url),'utf8');
test('official navigation starts in Find Place; the real station dialogue keeps booking, not a nationwide map',()=>{
 const map=read('city2d.js'),transit=read('city2d-transit.js'),sheet=read('city2d.css');
 assert.match(map,/const locateVehicle=button\('定位我的车辆'/);
 assert.doesNotMatch(map,/services\.id='findTransitServices'/);
 assert.match(transit,/if\(formalVehicles&&\(!station\?\.name\|\|!mode\|\|mode==='shuttle'\)\)\{findPlace\?\.\(\);return false\}/);
 assert.match(transit,/if\(!formalVehicles\)\{btn\(modes,.*私家车/);
 assert.match(transit,/if\(!operating&&!throughGate\)continue/);
 assert.doesNotMatch(transit,/搜索未运营线路|未运营路段 ·|规划中 · 无可搭乘实车/);
 assert.match(transit,/btn\(panel,firstAir&&national\?'登机出发'/);
 assert.match(transit,/function enterMetro2/);
 assert.match(transit,/open\.resumeRail=/);
 assert.doesNotMatch(sheet,/#tools #vehicle\{\s*display:none/);
});
