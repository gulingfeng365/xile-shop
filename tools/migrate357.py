for back in [False,True]:
 print(p.evaluate('b=>lab.atBusStop(b)',back))
 p.wait_for_function('lab.gate()',timeout=15000)
 assert p.evaluate('lab.migrate357()')
print('legacy seats OK')
