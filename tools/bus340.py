def ride():return p.evaluate('lab.ride()')
for back in [False,True]:
 data=p.evaluate('b=>lab.atBusStop(b)',back)
 print(data,flush=True)
 p.wait_for_function('lab.gate()',timeout=5500)
 seat=ride()
 assert seat[0]==data[5]
 p.locator('#viewToolsToggle').click()
 for i in range(1,17):
  p.locator('#turnRight').click()
  p.wait_for_function('i=>Number(lab.ride()[6])===i',arg=i%16)
  assert ride()[:2]==seat[:2]
 p.locator('#viewToolsToggle').click()
 p.locator('#mapToolsToggle').click()
 p.locator('#pocket').click()
 p.wait_for_function('document.querySelector("dialog[open]")')
 assert ride()[2]>seat[2]
 p.evaluate('lab.failClock()')
 cdp=p.context.new_cdp_session(p)
 cdp.send('Debugger.enable')
 stopped=[]
 cdp.on('Debugger.paused',lambda _:stopped.append(True))
 cdp.send('Debugger.pause')
 p.wait_for_timeout(150)
 assert stopped
 time.sleep(3.2)
 cdp.send('Debugger.resume')
 cdp.send('Debugger.disable')
 p.evaluate('lab.badClock()')
 p.wait_for_timeout(600)
 print('frozen + missing sample',ride(),flush=True)
 assert ride()[3] and ride()[:2]==seat[:2]
 p.evaluate('lab.normal();lab.recover()')
 p.wait_for_function('!lab.ride()[3]')
 assert ride()[:2]==seat[:2]
 p.get_by_role('button',name='关闭背包').click()
 assert p.evaluate('lab.finish()')==[True,0,None]
 print('arrived',ride(),flush=True)
