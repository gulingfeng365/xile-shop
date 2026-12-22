rules=p.evaluate('lab.signal355()')
print(rules)
a,b,c,d,e,f,g=rules
assert a==b and a['lights']!=c['lights'] and d['lights']==[0,2] and e['lights']==[0,0] and f==c and g['lights']==[0,0]
for driving in [False,True]:
 if driving:p.close();p=launch(browser)
 a,b,c=p.evaluate('d=>lab.stall355(d)',driving)
 print(driving,a,b,c)
 assert a==b and c>b
 assert not p.errors,p.errors
