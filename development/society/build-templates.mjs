// Content addressing is internal to the sandbox. Old inline JSON remains
// readable, and logical backup exports it without a template dependency.
import {createHash} from 'node:crypto';
const keyFor=body=>'sha256:'+createHash('sha256').update(body).digest('hex');
export const templateDDL='CREATE TABLE IF NOT EXISTS trial_templates(key TEXT PRIMARY KEY, body TEXT NOT NULL) WITHOUT ROWID';
export function storeTemplate(db,plan){
 const body=JSON.stringify(plan),key=keyFor(body);
 db.exec(templateDDL);
 db.prepare('INSERT OR IGNORE INTO trial_templates VALUES(?,?)').run(key,body);
 if(templateBody(db,key)!==body)throw Error('图纸摘要冲突');
 return key
}
export function templateBody(db,key){
 if(key===null||key.startsWith('{'))return key;
 if(!/^sha256:[a-f0-9]{64}$/.test(key))throw Error('未知图纸格式');
 const row=db.prepare('SELECT body FROM trial_templates WHERE key=?').get(key);
 if(!row||keyFor(row.body)!==key)throw Error('图纸缺失或摘要不匹配');
 return row.body
}
