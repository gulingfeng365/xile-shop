// Original model worker private RPC adapter. Never attach to public HTTP.
import {createNationalLife,nationalLifeAuthority} from './world63-national-life-service.mjs';
import {readSchedulerClock} from './world63-national-life-binding.mjs';
import {lifeNamespace} from './world63-national-life-report.mjs';
import {validLifeProgress} from './world63-national-life-closure.mjs';
import {fingerprint,parseBytes} from './world63-national-life-checkpoint.mjs';
import {readOriginalOpeningModelReference} from './world63-national-life-model-opening-reference.mjs';
import {createOriginalSealedModelRoutineReader,originalModelRoutineAuthority} from './world63-national-life-model-routine.mjs';
const read=createOriginalSealedModelRoutineReader({createNationalLife,nationalLifeAuthority,readOpeningReference:readOriginalOpeningModelReference,readClock:readSchedulerClock,lifeNamespace,validLifeProgress,fingerprint,parseBytes});
export const readOfficialOriginalModelRoutine=(env,q)=>read(env,q,originalModelRoutineAuthority);
