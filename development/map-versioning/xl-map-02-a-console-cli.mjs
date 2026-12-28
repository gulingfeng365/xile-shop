// JSON-line console. Provider file is explicitly selected by the local
// operator and supplies only the isolated controller's injection contract.
import {createInterface} from 'node:readline';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {createCandidateConsole} from './xl-map-02-a-console.mjs';
export async function runCandidateConsoleLines(controller,input,output){
 const rl=createInterface({input,crlfDelay:Infinity,terminal:false});
 for await(const line of rl){
   if(!line.trim())continue;
   try{const value=await controller.command(JSON.parse(line));output.write(JSON.stringify({ok:true,value})+'\n');}
   catch(error){output.write(JSON.stringify({ok:false,error:String(error.message),activationEligible:false})+'\n');}
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 if(process.argv.length!==3)throw Error('Usage: node xl-map-02-a-console-cli.mjs <explicit local provider.mjs>');
 const provider=await import(pathToFileURL(resolve(process.argv[2])).href);
 const dependencies=await provider.createLocalCandidateProviders();
 try{await runCandidateConsoleLines(createCandidateConsole(dependencies),process.stdin,process.stdout)}
 finally{await dependencies.close?.()}
}
