// Static original signed-map artifact audit; never starts the game.
import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
const [sourceRoot,parentRoot,supplementRoot,schoolReport,jointReport,airportSource,mode='annex']=process.argv.slice(2);
if(process.env.CITY_NATIONAL!=='1'||!sourceRoot||!parentRoot||!supplementRoot||!schoolReport||!jointReport||!airportSource||!['annex','transport'].includes(mode))throw Error('exact source roots, reports and archive mode required');
const src=readFileSync(new URL('../development/map-versioning/rebuild/freight-terminal-annex-preflight.mjs',import.meta.url),'utf8');
const base=pathToFileURL(join(resolve(sourceRoot),'development/map-versioning/rebuild/freight-terminal-annex-preflight.mjs')).href;
const shifted=src.replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(new URL(p,base).href));
const {inspectFreightAnnexes,inspectOriginalFreightTransportReferences}=await import('data:text/javascript;base64,'+Buffer.from(shifted).toString('base64'));
const args={sourceRoot,parentRoot,supplementRoot,schoolReport,jointReport,airportSourceText:readFileSync(airportSource,'utf8')};
console.log(JSON.stringify(mode==='annex'?await inspectFreightAnnexes(args):inspectOriginalFreightTransportReferences(args)));
