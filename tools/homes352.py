from collections import Counter
rows=p.evaluate('lab.homes352()')
print(Counter((r[1],bool(r[2]),r[5]) for r in rows).most_common(14))
print(rows[:4])
import re
floors=re.search("const floors='([14]+)'",(root/'development/society/home-market.mjs').read_text())[1]
assert len(rows)==len(floors)==len(set(r[3] for r in rows))==1890
assert all(r[2] and r[1]==floors[r[0]]+'01' and r[5]=='residential' for r in rows)
