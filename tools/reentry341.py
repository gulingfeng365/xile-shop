# Run with check340.py. Only this browser has synthetic state and a controlled response.
for i,mode in enumerate(['G102','K102','metro','tram']):
 if i:
  assert not p.errors,p.errors
  p.close()
  p=launch(browser)
 if mode=='tram':
  p.evaluate('lab.tram()')
  p.locator('#streetBoard').click(timeout=2500)
 elif mode=='metro':assert p.evaluate('lab.metro()')
 else:assert p.evaluate('m=>lab.rail(m,false)',mode)
 p.wait_for_function('lab.seat()[0]')
 p.wait_for_timeout(240)
 p.evaluate('lab.monitor()')
 a=p.evaluate('lab.snapshot()')
 print(mode,'start',a,flush=True)
 c=p.context.new_cdp_session(p)
 c.send('Debugger.enable')
 stopped=[]
 c.on('Debugger.paused',lambda _:stopped.append(True))
 c.send('Debugger.pause')
 p.wait_for_timeout(150)
 assert stopped
 time.sleep(3.05)
 c.send('Debugger.resume')
 c.send('Debugger.disable')
 p.wait_for_function('lab.snapshot()[3]>0',timeout=5000)
 p.wait_for_timeout(180)
 b=p.evaluate('lab.snapshot()')
 print('late',b,flush=True)
 assert b[0:2]==a[0:2] and b[2]-a[2]<1500
 p.evaluate("lab.mode('paused')")
 p.wait_for_function('lab.snapshot()[3]>=2')
 assert p.evaluate('lab.snapshot()')[:3]==b[:3]
 if mode in ['G102','K102','metro']:
  p.evaluate("lab.mode('different')")
  p.wait_for_function('lab.snapshot()[3]>=3')
  assert p.evaluate('lab.snapshot()')[:3]==b[:3]
 p.evaluate("lab.mode('valid')")
 p.wait_for_function('n=>lab.snapshot()[2]>n+1000',arg=b[2],timeout=5500)
 d=p.evaluate('lab.snapshot()')
 assert d[:2]==a[:2]
 print('recovered',d,flush=True)
