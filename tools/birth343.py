# Run from check340.py. Exercise the real first paint with the same new role.
cases=['default','moved','returned','auto','drive','wrong-room','new']
for case in cases:
 p.close()
 p=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 errors=[];p.errors=errors
 p.on('pageerror',lambda e:errors.append(str(e)))
 def intercept(route):
  u=urlsplit(route.request.url)
  assert u.hostname=='trial.invalid'
  f=site/Path(u.path).name
  if not f.is_file():return route.fulfill(status=503,json={})
  s=f.read_text()
  if f.name=='city2d.js':
   s+='\n'+(root/'tools/mobile340.js').read_text()+'''
 const option='''+json.dumps(case)+''';
 const origin343=originPose(coreX,coreY);
 const pose343={...origin343,version:2,mode:'national-63',scene:'street',at:Date.now()};
 if(option==='moved')Object.assign(pose343,{x:7894272,y:8325628});
 if(['drive','auto'].includes(option))pose343.scene=option;
 if(option!=='new')localStorage.setItem('xile.world63.visual-return.v1:'+testScope,JSON.stringify(pose343));
 testMe.birthHome={door:'road-963460497',home:'road-963460497#402',floor:4,room:option==='wrong-room'?'401':'402',x:7894172,y:8325628};
 if(option==='returned')localStorage.setItem('xile.world63.birth-applied.v1:'+testScope,testMe.birthHome.home);
 x=origin343.x;y=origin343.y;
 lab.inspect=()=>[[x,y],[pose343.x,pose343.y],trace340[0].slice(2,4)];
'''
  route.fulfill(body=s,content_type={'.html':'text/html','.css':'text/css'}.get(f.suffix,'text/javascript')+';charset=utf-8')
 p.route('**/*',intercept)
 p.goto('https://trial.invalid/open-world.html')
 p.wait_for_function('window.lab&&lab.active()')
 actual,saved,first=p.evaluate('lab.inspect()')
 print(case,actual,saved,first,errors,flush=True)
 assert not errors
 assert actual==first==([7894172,8325628] if case in ['default','new'] else saved)
