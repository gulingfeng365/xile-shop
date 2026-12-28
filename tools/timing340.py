assert p.evaluate('lab.plan(800,0)')
r=p.evaluate('lab.delay()')
rows=r['frames']
print('latency and clock jumps',r['reads'])
assert all(500<ms<=1600 and abs(jump)<1 for ms,jump in r['reads'])
assert rows[-1][3]-rows[0][3]>120
assert sum(1 for f in rows if f[-1])>len(rows)*.5
deltas=[[b[i]-a[i] for a,b in zip(rows,rows[1:])] for i in range(3)]
for k,series in enumerate(deltas):
 print(['RAF','scheduled','ordinary'][k],len(series),min(series),sorted(series)[int(.95*len(series))],max(series))
 assert 0<min(series) and max(series)<450
