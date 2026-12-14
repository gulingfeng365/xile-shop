// Synthetic CI keys, consumed via pipe into the private Worker bundle.
const hex=b=>Buffer.from(b).toString('hex'),signers=[];
for(const source of ['player','political-npc','certifier']){
 const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
 signers.push({source,keyId:'qa-cloud-all500-'+source,publicKey:hex(await crypto.subtle.exportKey('raw',pair.publicKey)),
  privateJwk:await crypto.subtle.exportKey('jwk',pair.privateKey)});
}
const aes=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt','decrypt']);
process.stdout.write(JSON.stringify({signers,aes:await crypto.subtle.exportKey('jwk',aes)}));
