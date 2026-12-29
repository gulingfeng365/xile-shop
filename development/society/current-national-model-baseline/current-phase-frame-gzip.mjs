// Candidate checkpoint encoding; compression does not alter model events or
// decoded phase bytes. The maximum decompressed frame size must be supplied
// by the verified lane scope, never by untrusted gzip metadata.
export async function compressCurrentPhaseFrame(raw){
 if(!(raw instanceof Uint8Array)||raw.length<8||raw.length>131072)throw Error('frame bound');
 return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
}
export async function decompressCurrentPhaseFrame(z,limit){
 if(!(z instanceof Uint8Array)||z.length<18||!Number.isInteger(limit)||limit<8||limit>131072||z.length>limit+1024)throw Error('compressed frame bound');
 const out=new Uint8Array(limit),reader=new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();let n=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(n+value.length>limit)throw Error('compressed frame overflow');out.set(value,n);n+=value.length}}
 finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
 if(n<8)throw Error('empty frame');
 return out.subarray(0,n);
}

