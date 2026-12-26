// npm install --no-save gltf-validator@2.0.0-dev.3.10
const { validateBytes } = require('gltf-validator');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(process.argv[2] || 'site/three-walk/assets');
async function validate() {
  const summary = {};
  for (const file of fs.readdirSync(root, {recursive:true}).filter(f=>f.endsWith('.glb')).sort()) {
    const bytes = fs.readFileSync(path.join(root,file));
    const {issues,info} = await validateBytes(bytes, {uri:file,maxIssues:0});
    const {numErrors:errors,numWarnings:warnings,messages} = issues;
    const document = JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
    const embedded = (document.images||[]).every(i=>i.bufferView!==undefined && !i.uri);
    const codes = {};
    for (const issue of messages) codes[issue.code]=(codes[issue.code]||0)+1;
    summary[file] = {sha256:crypto.createHash('sha256').update(bytes).digest('hex'),
      bytes:bytes.length, triangles:info.totalTriangleCount, textures:document.images?.length || 0,
      embedded,errors,warnings,codes};
    if (errors || !embedded) {
      console.error(file,messages.filter(m=>!m.severity).slice(0,3));
      process.exitCode=1;
    }
  }
  console.log(JSON.stringify(summary,null,2));
}
validate();
