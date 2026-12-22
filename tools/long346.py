p.set_default_timeout(60000)
target=p.evaluate('lab.remote346()');print(target,flush=True)
for i in range(20):
 p.wait_for_timeout(1000)
 a=p.evaluate('lab.summary()')
 print(a,flush=True)
 if not a[1] or '没找到' in a[0]:break
assert not a[1] and '已核对步行路径' in a[0]
p.get_by_text('确认并开始',exact=True).click()
p.wait_for_timeout(1200)
print('approach',p.evaluate('lab.summary()'),flush=True)
seen=set()
vehicles=set()
for j in range(1550):
 r=p.evaluate('lab.advance345()')
 if not j%24 or r[0] not in seen:print(j,r,flush=True)
 seen.add(r[0])
 if r[0]=="ride":vehicles.add(r[5])
 if r[0] in ("last","approach"):assert r[4]<2,r
 if r[0]=='arrived':break
 p.wait_for_timeout(24)
assert {'ride','last','arrived'}<=seen,seen
assert (r[1]-target[0][0])**2+(r[2]-target[0][1])**2<841,r
assert len(vehicles)==1 and next(iter(vehicles)).startswith("ct329/0|1/1/"),vehicles
assert p.evaluate('lab.near347()')==target[1]
