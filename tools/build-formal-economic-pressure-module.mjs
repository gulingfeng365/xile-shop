import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const base='development/society/';const read=n=>readFileSync(base+n,'utf8');const planner=read('world63-formal-pop-economic-pressure.mjs');
const cut=planner.indexOf('// Reuse existing review planner');if(cut<0)throw Error('planner boundary');const core=planner.slice(0,cut).replace(/^import .*?;\n/m,'');const data=read('world63-formal-economic-cohorts.mjs');const route=read('world63-formal-economic-pressure-runtime.mjs').replace(/^import .*?;\n/gm,'');const output=core+data+route;const target=process.argv[2];if(!target)throw Error('pass explicit isolated output file');writeFileSync(target,output);console.log(createHash('sha256').update(output).digest('hex'));
