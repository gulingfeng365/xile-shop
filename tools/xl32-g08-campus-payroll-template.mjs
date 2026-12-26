// Build the optional teaching-event reader in the schema text BEFORE
// creating an empty test store. This module cannot access a database.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const read=suffix=>readFileSync(new URL('../development/society/world63-academic-service-campus-payroll'+suffix+'.sql',import.meta.url),'utf8');
const sourceHash='5b15ed7fc62faf905c8a4b4a7253c37e482f562e000bf55f2ee5ecd09a6a0368';
export function campusPayrollTemplate(source){
 if(createHash('sha256').update(source).digest('hex')!==sourceHash)throw Error('review the changed academic work owner first');
 const begin=source.indexOf('CREATE VIEW pop_pilot_work_academic_event AS');
 const end=source.indexOf('CREATE TRIGGER pop_pilot_work_academic_actions_no_rewrite',begin);
 if(begin<0||end<=begin)throw Error('missing original lesson view');
 return source.slice(0,begin)+read('')+'\n'+source.slice(end);
}
export const campusPayrollGuards=()=>read('-guards');
