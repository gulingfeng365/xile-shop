from pathlib import Path
import sqlite3

root = Path(__file__).resolve().parents[2]
schema_files = (
    'database/schema.sql',
    'database/migrations/youdan-bank.sql',
    'database/migrations/youdan-credit.sql',
    'database/migrations/youdan-debit-checkout.sql',
)
ddl = '\n'.join((root / path).read_text() for path in schema_files)
sql = Path(__file__).with_name('r119-retail-gross-source.sql').read_text()
parameters = {
    'from_iso': '2026-12-11T08:00:00.000Z',
    'until_iso': '2026-12-18T08:00:00.000Z',
}
print('SQLite', sqlite3.sqlite_version)
for labelled_variant in ('checked-in schema', 'hypothetical index (memory only)'):
    db = sqlite3.connect(':memory:')
    db.executescript(ddl)
    if labelled_variant.startswith('hypothetical'):
        db.execute('CREATE INDEX audit_memory_only ON orders(created_at,id)')
    print(labelled_variant)
    for row in db.execute('EXPLAIN QUERY PLAN ' + sql, parameters):
        print(row[3])
    db.close()
