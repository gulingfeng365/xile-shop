for n in range(4):
 if n:p.close();p=launch(browser)
 r=p.evaluate('n=>lab.bend356(n%2?-1:1,n>1)',n)
 print(r,flush=True)
 assert r['peak']>.15 and r['err']<10 and not r['off']
 assert (75<r['travel']<140 if n>1 else 278<=r['travel']<=286)
