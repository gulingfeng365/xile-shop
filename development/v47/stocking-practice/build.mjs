import fs from 'node:fs';
const modules=Object.fromEntries(['worker.mjs','model.mjs','assets.mjs'].map(n=>[n,fs.readFileSync(new URL(n,import.meta.url),'utf8')]));
process.stdout.write(JSON.stringify(modules));
