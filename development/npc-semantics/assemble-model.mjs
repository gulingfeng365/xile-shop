import fs from 'node:fs';
import {parseResponse} from './src/meaning.mjs';
const inputs=JSON.parse(fs.readFileSync('fixtures.json','utf8'));
const outputs=inputs.map((input,i)=>JSON.parse(fs.readFileSync('exact-'+i+'.json','utf8')));
const values=[];
for(const [i,output] of outputs.entries()){
 try{values.push(parseResponse([inputs[i]],{choices:[{finish_reason:output.finish,message:{content:output.content}}]})[0]);}
 catch(e){console.error('Failed',inputs[i].id,e.message,output.content);process.exitCode=1;}
}
if(values.length===inputs.length){
 const output={content:JSON.stringify(values),finish:'stop',model:outputs[0].model,usage:outputs.map(x=>x.usage)};
 fs.writeFileSync('actual-provider.json',JSON.stringify({inputs,output},null,2));
}
