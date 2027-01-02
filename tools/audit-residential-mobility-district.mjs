import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {reconcileResidentialMobility} from '../development/map-versioning/rebuild/residential-mobility-district-candidate.mjs';
const [sourceRoot,parentRoot,incomeFile,historicalReferenceFile,physicalEvidenceFile]=process.argv.slice(2);
if(process.env.CITY_NATIONAL!=='1'||!physicalEvidenceFile)throw Error('required original map/source paths');
const report=await reconcileResidentialMobility({sourceRoot,parentRoot,incomeEncoded:readFileSync(incomeFile,'utf8'),referenceBytes:readFileSync(historicalReferenceFile),physicalBytes:readFileSync(physicalEvidenceFile)});
const raw=JSON.stringify(report),digest=createHash('sha256').update(raw).digest('hex'); if(digest!=='870599be654fff6eb60ad493742b2c5c3178466d261f42b2702c9630b70567ea')throw Error('independent canonical report digest differs '+digest);console.log(raw);
