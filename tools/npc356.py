p.evaluate("import('/world63-assets/npc356.js').then(()=>true)")
rows=p.evaluate('npc356()')
for r in rows:
 print(r)
 assert r['newDeviation']<1e-6 and r['headingError']<.001 and r['actualDeviation']<8 and r['maxStep']<15.61 and r['movingHeading']<.145
 assert min(r['heldOnRed'],r['crossed'],r['oppositeBlock'])>0
