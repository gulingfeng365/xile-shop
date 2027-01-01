import os,sys
from playwright.sync_api import sync_playwright
out=sys.argv[1];os.makedirs(out,exist_ok=True)
w=sync_playwright().start()
b=w.chromium.launch(executable_path=os.getenv("CHROME","/usr/bin/chromium"),args=["--no-sandbox","--enable-unsafe-swiftshader"])
p=b.new_page(viewport={'width':480,'height':360})
def hook(r):
 a=r.fetch();r.fulfill(response=a,body=a.text().replace('return {root,update','window.pose=setPose;window.ped=root;return {root,update').replace('renderer.render(scene,camera);','window.cam=camera;window.draw=()=>renderer.render(scene,camera);renderer.render(scene,camera);'))
p.route('**/pedestrian.js*',hook);p.route('**/renderer.js*',hook)
p.goto('http://127.0.0.1:8111/explore?peopleAt=1.17');p.locator('#enter').click();p.wait_for_selector('#inspect-walker',timeout=50000)
import json,base64
frames=p.evaluate("""async()=>{let T=await import('/three-walk/vendor/three.module.min.js'),v=new T.Vector3(),s;ped.traverse(o=>{if(o.material?.name=='Sneakers')s=o});let frames=[];
for(let i=0;i<=48;i++){pose(1.17+i/24,0,1);ped.updateMatrixWorld(true);let feet=[[],[]];for(let j=0;j<s.geometry.attributes.position.count;j++){v.fromBufferAttribute(s.geometry.attributes.position,j);let k=+(v.x>0);s.applyBoneTransform(j,v).applyMatrix4(s.matrixWorld);feet[k].push([v.y-.038,v.z,j])}
let url='';if(i%3==0){cam.fov=70;cam.updateProjectionMatrix();cam.position.set(-1.25,1,ped.position.z);cam.lookAt(-3.05,.93,ped.position.z);draw();url=document.querySelector('#world').toDataURL('image/jpeg',.88)}
frames.push([feet.map(f=>f.sort((a,b)=>a[0]-b[0]).slice(0,30)),url])}return frames}""")
for i,(_,url) in enumerate(frames):
 if url:open(out+'/g%02d.jpg'%i,'wb').write(base64.b64decode(url.split(',')[1]))
json.dump([f for f,u in frames],open(out+'/feet.json','w'))
b.close();w.stop()
