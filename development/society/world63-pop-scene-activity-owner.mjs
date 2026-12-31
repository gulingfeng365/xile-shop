import {createSelectedCompactSceneActivityReader} from './world63-pop-selected-compact-scene-activity.mjs';
import {createFormalPopulationStateInitializer,formalPopulationStateAuthority} from './world63-pop-initial-simulation-state.mjs';
import {createFormalPopulationActivityScheduler,formalPopulationActivityAuthority,modelDailyActivity,formalPopulationActivityApprovalHash} from './world63-pop-national-daily-activity.mjs';
import {generatedFormalCidProposal} from './world63-pop-formal-durable.mjs';
import {currentCompactActivityApprovalSQL} from './world63-pop-compact-individual-provenance.mjs';
// Reuse existing exact current proof SQL and original state/activity owners,
// but pass only their read capabilities to the selected-plan adapter.
export function createFormalSelectedCompactSceneActivityReader({loadC38}={}){
 return createSelectedCompactSceneActivityReader({loadC38,createState:createFormalPopulationStateInitializer,stateAuthority:formalPopulationStateAuthority,createScheduler:createFormalPopulationActivityScheduler,activityAuthority:formalPopulationActivityAuthority,modelDailyActivity,generatedCid:generatedFormalCidProposal,activityApprovalHash:formalPopulationActivityApprovalHash,currentApprovalSQL:currentCompactActivityApprovalSQL});
}
