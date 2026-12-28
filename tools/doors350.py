assert p.evaluate("lab.coach350()")==128
for back in [False,True]:
 print(p.evaluate('b=>lab.atBusStop(b)',back))
 p.wait_for_function('lab.gate()',timeout=6500)
 assert p.evaluate('lab.alight350()')==[True,0,None]
print('alight both pass')
silver=p.evaluate('lab.silver350()')
print(silver)
assert len(silver)==2 and all(a==b and right and not left for a,b,right,left in silver)
stats,n,errors,others=p.evaluate('lab.doors350()')
print(stats,n,errors,others)
assert not n and not others and stats['local'] and stats['cross'] and stats['east'] and stats['west']
