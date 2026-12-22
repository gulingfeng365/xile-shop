r=p.evaluate('lab.audit357()')
print(r)
assert r['runs']==324 and r['err']<.025 and r['peak']<.15 and r['maxStep']<=18.001 and r['doorSpeed']<2
