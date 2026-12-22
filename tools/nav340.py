def info():return p.evaluate('lab.info2()')
def arrive():p.wait_for_function('!lab.info2()[4]',timeout=20000)
p.wait_for_timeout(800)
x,y=info()[:2]
assert p.evaluate('lab.plan(17,0)')
arrive()
print('short',info(),flush=True)
assert 0<info()[0]-x<=17.1
x,y=info()[:2]
assert p.evaluate('lab.plan(620,0)')
p.wait_for_function('lab.info2()[4]')
p.locator('#stick').tap()
assert info()[4]
p.wait_for_timeout(1100)
walk=info()[0]-x
assert walk>10
p.set_viewport_size(dict(width=915,height=412))
p.wait_for_timeout(600)
assert info()[4]
p.locator('#run').click()
a=info()[0]
p.wait_for_timeout(1100)
run=info()[0]-a
print('walk/run',walk,run,info(),flush=True)
p.set_viewport_size(dict(width=412,height=915))
p.wait_for_timeout(500)
assert info()[4]
print('portrait',info(),flush=True)
arrive()
print('end',info(),flush=True)
assert abs(info()[0]-x-620)<16
rows=p.evaluate('lab.trace()')
gaps=sorted(b[0]-a[0] for a,b in zip(rows[5:],rows[6:]))
print('frames p95 max body frames',len(rows),gaps[int(len(gaps)*.95)],max(gaps),sum(r[6]>0 for r in rows))
assert run>walk and max(gaps)<450
