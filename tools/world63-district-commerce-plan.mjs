import {readFile} from 'node:fs/promises';
import {readIncomeAggregate} from '../development/society/world63-c38-income-read-runtime.mjs';
import {planDistrictCommerce} from '../development/society/world63-district-commerce-plan.mjs';
const src=await readFile(new URL('../development/society/world63-c38-income-projection.json.gz.b64',import.meta.url),'utf8');
const projection=await readIncomeAggregate(src);
const report=planDistrictCommerce(projection);
if(process.argv.includes('--summary')){
 const {districts,cities,...summary}=report;
 console.log(JSON.stringify({...summary,districtCount:districts.length,cityCount:cities.length},null,2));
}else console.log(JSON.stringify(report,null,2));
