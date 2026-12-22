p.set_default_timeout(12000)
def pick(key,mode='places'):
 p.locator('#trip').click()
 p.locator('#findMapGround' if mode=='ground' else '#findMapMarker').click()
 p.wait_for_timeout(300)
 points=p.evaluate('lab.pick347()')
 def tap(k):
  p.touchscreen.tap(*points[k][:2])
  a=p.evaluate('lab.picked347()')
  print(k,a,flush=True)
  return a
 if mode=='places':
  assert tap('blank')[0]=='places'
  assert tap('wall')[0]=='places'
 else:assert tap('wall')[0]=='ground'
 a=tap(key)
 assert a[2] and '没有可用入口' not in a[1]
 if key=='building':assert points[key][5] in a[3]
 if key=='blank':assert '所选地面' in a[3]
 if key=='road':assert '附近' in a[3]
 p.locator('#walkTrip').check()
 p.locator('[data-civic-destination]').click()
 p.wait_for_timeout(300)
 print(p.evaluate('lab.picked347()'),flush=True)
 assert not p.evaluate('lab.picked347()[2]')
for key in ['building','road','blank']:
 if key!='building':
  assert not p.errors
  p.close()
  p=launch(browser)
 pick(key,'ground' if key=='blank' else 'places')
sample=p.evaluate('lab.entrances347()');print(sample,flush=True)
assert sample[0]>7000 and sample[1]==0 and sample[3]==63
index,bad=p.evaluate('lab.index347()')
print(index,bad,flush=True)
assert not bad and index['pickup'][0]==63 and all(not row[1] for row in index.values())
