for n in range(5):
 if n:p.close();p=launch(browser)
 r=p.evaluate('n=>lab.ramp356(n>1,n%2?1:-1,n===4)',n)
 print(r,flush=True)
 assert r['throttle']==0 and r['delta']<.04
 if n<4:assert r['err']<.001 and r['phase']=='arrived'
 else:assert r['phase']=='off' and r['err']>30
