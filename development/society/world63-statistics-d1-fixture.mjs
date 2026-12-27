// Mirror only the in-memory synthetic fixture. SQLite built each row through
// the original guards. Copy it in dependency order, then restore its guards.
export async function copyFixture(from, db) {
  const objects=from.prepare('SELECT type,name,sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY rowid').all();
  const tables=objects.filter(x=>x.type==='table');
  const send=async list=>{
    for (let i=0;i<list.length;i+=32) await db.batch(list.slice(i,i+32));
  };
  await send(tables.map(t=>db.prepare(t.sql)));
  // The NPC account references a principal created by a later migration.
  for (const {name} of tables.sort((a,b)=>Number(a.name==='bank_accounts')-Number(b.name==='bank_accounts'))) {
    const rows=from.prepare('SELECT * FROM '+name).all().map(r=>Object.values(r));
    if (!rows.length) continue;
    const width=rows[0].length, step=Math.floor(96/width), statements=[];
    for (let i=0;i<rows.length;i+=step) {
      const chunk=rows.slice(i,i+step);
      const values=chunk.map(()=> '(' + Array(width).fill('?').join(',') + ')');
      statements.push(db.prepare('INSERT INTO '+name+' VALUES '+values.join(',')).bind(...chunk.flat()));
    }
    await send(statements);
  }
  await send(objects.filter(x=>x.type!=='table').map(t=>db.prepare(t.sql)));
}
