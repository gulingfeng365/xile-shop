// Offline disposable fixture. No route may initialize or enroll an identity.
import {aidApproval} from './xl32-g07-aid-store.mjs';
import {initializeShiftTestStore} from './xl32-g07-shift-runtime.mjs';
import {commandJobs,jointJobs,commandVersion} from '../development/society/world63-public-safety-command-authority.mjs';

export function commandApproval({joint=false}={}) {
  return {version:commandVersion,approved:true,isolated:true,proofId:'synthetic-combined-duty',
    agreement:aidApproval(),vest:1,kit:1,
    ...(joint && {joint:{approved:true,isolated:true,fire:1,flood:1}}),
    jobs:(joint ? jointJobs : commandJobs).map(j => ({
      roleKey:j.roleKey,certificate:j.certificate,budget:j.wage,capacity:1
    }))};
}
export async function initializeCommandTest(db,seed,approval = commandApproval()) {
  await initializeShiftTestStore(db,{command:true});
  return seed.bootCommand(db,approval);
}
