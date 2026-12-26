# Synthetic in-progress leg only. No transport authorization or payment is tested here.
for mode in ['渡轮','城际','大巴']:
 assert not p.errors
 p.close();p=launch(browser)
 print(mode,p.evaluate('m=>lab.fixtureLeg(m)',mode))
 p.evaluate('lab.monitor()')
 a=p.evaluate('lab.snapshot()')
 assert a[0]==mode
 p.evaluate('lab.badClock()')
 p.wait_for_function('lab.snapshot()[3]>0')
 p.wait_for_timeout(250)
 b=p.evaluate('lab.snapshot()')
 assert b[0:2]==a[0:2] and b[2]<1000
 p.evaluate("lab.normal();lab.mode('valid')")
 p.wait_for_function('lab.snapshot()[2]>1000')
 assert p.evaluate('lab.snapshot()')[:2]==a[:2]
 p.wait_for_function('!lab.seat()[0]',timeout=11000)
 assert p.evaluate('lab.phase()-lab.start')>=a[4]*1000
 print('arrived',p.evaluate('lab.phase()-lab.start'),a[4]*1000)
