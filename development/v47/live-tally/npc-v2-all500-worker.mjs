// Local production-sized synthetic acceptance worker. No network or account keys.
import {parentPort,workerData} from 'node:worker_threads';
import {exercise} from './npc-v2-all500-fixture.mjs';
import {newNpcV2PrivateBallotVault} from './npc-v2-private-ballots.mjs';
import {newNpcV2ReceiptSigner} from './npc-v2-count-runner.mjs';
const privateKey=await crypto.subtle.importKey('jwk',workerData.npcJwk,'Ed25519',false,['sign']);
const aes=await crypto.subtle.importKey('jwk',workerData.vaultJwk,{name:'AES-GCM'},false,['encrypt','decrypt']);
const vault=newNpcV2PrivateBallotVault({key:aes,keyId:'qa-all500-vault'});
const signer=newNpcV2ReceiptSigner('qa-all500-npc',privateKey);
for(let part=workerData.start;part<workerData.end;part++){
 let archive;
 const {receipt,evidenceHash}=await exercise(part,async x=>{archive=await vault.seal(x);});
 const envelope=await signer.sign(receipt);
 const ack=new Promise(resolve=>parentPort.once('message',resolve));
 parentPort.postMessage({part,evidenceHash,envelope,archive});
 if(await ack!==part)throw Error('parent acknowledgement mismatched');
}
parentPort.close();
