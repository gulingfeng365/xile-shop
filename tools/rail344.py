# Run via check341.py, using only in-memory service records.
for i,(line,back) in enumerate((l,b) for l in ('G102','K102') for b in (False,True)):
 if i:
  assert not p.errors,p.errors
  p.close()
  p=launch(browser)
 assert p.evaluate('([l,b])=>lab.rail(l,b)',[line,back])
 p.wait_for_function('lab.seat()[0]',timeout=6000)
 p.evaluate("()=>{lab.monitor();lab.guard344()}")
 p.wait_for_function('lab.snapshot()[3]>0',timeout=6000)
 a=p.evaluate('lab.snapshot()')
 for mode in ['shift','origin','generation','missing']:
  p.evaluate('m=>lab.mode(m)',mode)
  p.wait_for_function('n=>lab.snapshot()[3]>n',arg=a[3],timeout=6000)
  p.wait_for_timeout(150)
  b=p.evaluate('lab.snapshot()')
  assert a[:3]==b[:3],(line,mode,a,b)
  a=b
 p.evaluate("lab.mode('valid')")
 p.wait_for_function('v=>lab.snapshot()[2]>v+500',arg=a[2],timeout=6000)
 p.evaluate("lab.finish344(false)")
 p.wait_for_function('lab.calls344()>0',timeout=6000)
 assert p.evaluate('lab.seat()[0]')
 p.evaluate("lab.finish344(true)")
 p.wait_for_function('!lab.seat()[0]',timeout=6000)
 assert p.evaluate('lab.calls344()')==1
 station,room,x,y=p.evaluate('lab.arrival344()')
 assert station==a[1] and room.startswith('metro-') and [x,y]==[420,470],(station,room,a)
 print(line,back,'verified',a[:2],p.evaluate('lab.seat().slice(7,9)'),flush=True)
