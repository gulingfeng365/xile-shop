// Derivative, reproducible aggregate for code review. The complete table
// remains in the chosen local output directory and is checked by digest.
import {put} from '../artifact.mjs';
import {reviewedScreen,screenHash} from './evidence.mjs';
const [input,out]=process.argv.slice(2);
const {pin,sourceHashes,scenarios,thresholds,doorCensus,unique,nation,unprotected,priorities}=reviewedScreen(input);
put(out,{pin,screenHash,sourceHashes,scenarios,thresholds,doorCensus,unique,nation,unprotected,priorities});
