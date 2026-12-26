import base64
a=p.evaluate('lab.fields359()')
preview=a.pop('preview')
print(a,flush=True)
if os.getenv('FIELD_PREVIEW'):Path(os.environ['FIELD_PREVIEW']).write_bytes(base64.b64decode(preview.split(',')[1]))
phases=[p.evaluate('t=>lab.grow359(t)',t) for t in [0,0,120000,240000,360000,480000,720000,1080000,1460000,0]]
print(phases)
assert all(a==b for a,b,_ in phases) and len(set(b for _,b,_ in phases))>=3 and phases[0]==phases[-1]
assert all(n==5 for _,n in a['stages'])
assert a['count']==2520 and a['cities']==63 and len(a['stages'])==8
assert len(set(s for _,_,s in phases))>=3
p.locator('#viewToolsToggle').click()
p.locator('#turnRight').click()
p.wait_for_timeout(450)
assert p.evaluate('lab.grow359(240000)')==phases[3]
p.evaluate("Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))")
p.wait_for_timeout(180)
p.evaluate("Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'))")
assert p.evaluate('lab.grow359(720000)')==phases[6]
p.reload()
p.wait_for_function('window.lab && lab.active()')
p.evaluate('lab.fields359().count')
assert p.evaluate('lab.grow359(720000)')==phases[6]
print('rotation, hide, reload OK')
ponds,variants,scenes,uses=p.evaluate('lab.ponds359()')
print(ponds,variants,scenes,uses)
assert len(ponds)==variants and variants>0 and all(city==2 and n in [0,1,6] for city,n in ponds)
assert len(uses)>=5 and len(scenes)>=5
