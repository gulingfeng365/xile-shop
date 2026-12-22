gap,follow,resume=p.evaluate('lab.yielding()')
print('gap follow resume',gap,follow,resume)
assert 29<=gap<=31 and follow>80 and resume>100
event=p.evaluate('lab.impact()')
print(event)
assert event['initial']+[0]==event['after'] and event['delta']<=12.01 and (event['first'],event['count'])==(1,2)
print(p.evaluate('lab.tram()'))
p.locator('#streetBoard').click(timeout=2000)
assert p.evaluate('lab.seat()[0]')=='有轨电车'
p.locator('#viewToolsToggle').click()
for selector in ['#turnLeft','#turnRight','#north']:
 p.locator(selector).click()
 assert p.evaluate('lab.seat()[0]')=='有轨电车'
p.wait_for_function('!lab.seat()[0]',timeout=20000)
print('tram arrival',p.evaluate('lab.info2()'))
assert not p.errors
p.close();p=launch(browser)
assert p.evaluate('lab.metro()')
for i in range(1,5):
 p.get_by_role('button',name='车辆视角 '+str(i)+'/16').click()
 assert p.evaluate('lab.seat()[0]')=='地铁'
print('metro',p.evaluate('lab.seat()'))
