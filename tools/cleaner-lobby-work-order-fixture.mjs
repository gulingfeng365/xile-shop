// Test-only work-order fixture: no HTTP, D1, gameplay wallet, payroll, or
// integration imports. Only a fixture controller may issue and sample roles.
import {cleanerFirm,cleanerRole,cleanerAtLobby} from '../site/city2d-jobs.js';
import {cleanerLobbyStain,paintCleanerLobbyStain} from '../site/city2d-cleaner-trial-art.js';
export {cleanerLobbyStain,paintCleanerLobbyStain};

import {createIsolatedCleanupOrder} from './isolated-cleanup-order.mjs';
export function createCleanerLobbyWorkOrderFixture(){
 return createIsolatedCleanupOrder({target:cleanerLobbyStain,
  atTarget:s=>cleanerAtLobby(s,true)&&Math.hypot(s.x-cleanerLobbyStain.x,s.y-cleanerLobbyStain.y)<=26,
  eligible:proof=>proof?.firm===cleanerFirm&&proof?.role===cleanerRole&&proof?.activeShift===true,
  claimedText:'已领取门厅地面清扫任务。',
  completeText:'门厅污渍已清理。未触发工资或物品结算。'
 })
}
