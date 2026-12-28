s=p.evaluate('lab.sweep356()')
print(s)
assert s[0]>=908 and s[1:3]==[63,0]
c=p.evaluate('lab.cruise356()')
print(c)
assert c['routes']==c['bends']>=22 and 0<c['maxAngle']<.05 and 0<c['maxGap']<15
