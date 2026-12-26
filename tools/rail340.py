def click(label):
 p.get_by_role('button',name=label,exact=True).click(timeout=3500)
for i,(train,back) in enumerate([('G102',False),('K102',True),('G102',True)]):
 if i:assert not p.errors;p.close();p=launch(browser)
 assert p.evaluate("([name,back])=>lab.rail(name,back)",[train,back])
 p.wait_for_function('lab.seat()[9]')
 state=p.evaluate('lab.seat()')
 assert state[1]==train and state[4]!=state[5]
 game=p.locator('#game')
 hud=p.locator('.railJourneyBar')
 assert hud.bounding_box()['height']<=48
 before=game.bounding_box()
 click('选项')
 assert before==game.bounding_box()
 click('下一站下车')
 click('收起')
 assert '下站下车' in hud.inner_text()
 click('选项')
 click('取消下车')
 assert '剩 1 站' in hud.inner_text()
 click('看车尾')
 click('跟车右转')
 click('回车厢')
 p.wait_for_function('lab.seat()[2]')
 for width,height in [(390,844),(844,390),(360,740)]:
  p.set_viewport_size(dict(width=width,height=height))
  p.wait_for_function('innerWidth==='+str(width))
  if train=='G102':
   click('车厢右转')
   p.wait_for_function('lab.seat()[3]=="90"')
   click('车厢左转')
   p.wait_for_function('lab.seat()[3]=="0"')
  click('车外跟车')
  click('跟车左转')
  click('回车厢')
  assert p.evaluate('lab.seat()')[4:9]==state[4:9]
  assert p.evaluate("document.querySelector('#trainHud').getBoundingClientRect().right<=innerWidth")
 print('verified',train,back,p.evaluate('lab.seat()'),flush=True)
