// From repository root. Apply only to a temporary copy. No website requests.
import {mkdtempSync,readFileSync,rmSync, mkdirSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const path='site/city2d-society.js', base=readFileSync(path,'utf8')
const dir=mkdtempSync(resolve(tmpdir(),'capacity-'))
let fixed
try{
 mkdirSync(resolve(dir,'site'))
 writeFileSync(resolve(dir,path),base)
 execFileSync('git',['apply',resolve('tools/xl32-g11-capacity-guard.patch')],{cwd:dir})
 execFileSync(process.execPath,['--check',path],{cwd:dir})
 fixed=readFileSync(resolve(dir,path),'utf8')
}finally{rmSync(dir,{recursive:true,force:true})}
const fixture=readFileSync('development/releases/formal-workforce-capacity-r594/chromium-fixture-test.mjs','utf8')
const data=JSON.parse(fixture.slice(fixture.indexOf('response=')+9,fixture.indexOf(',script=')))
// Replay the checked-in handler test against the shipped auxiliary module.
// Preserve the original SQLite ownership, HTTP method and zero-write assertions.
function nativeResponses(){
 const cwd='development/society'
 const test=readFileSync(cwd+'/world63-formal-workforce-capacity-runtime.test.mjs','utf8')
 const runtime='./pop-formal-workforce-capacity-runtime.mjs'
 const input=test.replace('./world63-formal-workforce-capacity-runtime.mjs',runtime)
  .replace('let own=await r.json();',`let own=await r.json();
   const denied=await fetchFormalWorkforceCapacity(req('&city=0'),e,auth(null))
   assert.equal(denied.status,401)
   console.log('CAPACITY '+JSON.stringify({public:a,owned:own,denied:await denied.json()}));
  `)
 assert(input.includes(runtime)&&input.includes('CAPACITY '))
 const out=execFileSync(process.execPath,['--input-type=module'],{input,cwd,encoding:'utf8'})
 const samples=JSON.parse(out.split('\n').find(line=>line.startsWith('CAPACITY ')).slice(9))
 assert.equal(samples.public.all.units,3)
 return samples
}
const native=nativeResponses()
const browser=await chromium.launch({executablePath:process.env.XILE_CHROMIUM_BINARY,args:['--no-sandbox']})
async function verify(source,width,height,samples=data){
 const legacy=source===base,errors=[]
 const page=await browser.newPage({viewport:{width,height},isMobile:width<600,hasTouch:true})
 page.setDefaultTimeout(3600)
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>{errors.push(r.request().url());return r.abort()})
 await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><main></main><aside></aside>')
 const start=source.indexOf('function appendFormalWorkforceCapacity(')
 await page.addScriptTag({content:source.slice(start,source.indexOf('\n}',start)+2)})
 await page.evaluate(data=>{
  window.samples=data
  window.calls=[]
  window.settings={city:0,cityName:'喜乐',endpoint:'/society',active:()=>true,
   industries:Array.from({length:12},(_,i)=>({name:'行业'+i})),firmKey:'0',state:{},
   fetcher:(url,opts)=>new Promise(done=>{
    if(opts.method&&opts.method!=='GET')throw Error('write')
    calls.push(ok=>done({ok,status:ok?200:401,json:async()=>ok?data[url.includes('firm=')?'owned':'public']:data.denied??null}))
   })}
  appendFormalWorkforceCapacity(document.querySelector('main'),settings)
 },samples)
 const reply=async(i,ok=true)=>{
  await page.waitForFunction(i=>calls.length>i,i)
  await page.evaluate(([i,ok])=>calls[i](ok),[i,ok])
 }
 const tap=t=>page.getByText(t,{exact:true}).tap()
 const owner=()=>tap('读取当前单位'),toggle=()=>tap('本人经营单位核验（必须是经营者）')
 const reload=()=>tap('读取正式岗位数据'),rows=()=>page.locator('ul li').count()
 const hasOwner=async()=>(await page.locator('body').innerText()).includes('当前本单位 ·')
 await tap('正式岗位容量与招聘进度')
 await reply(0)
 assert.equal(await rows(),12)
 await page.evaluate(()=>appendFormalWorkforceCapacity(document.querySelector('aside'),settings))
 await toggle()
 await owner()
 await reply(1)
 assert(await hasOwner())
 assert.equal(await page.evaluate(()=>calls.length),2)
 await reload()
 // The live R595 view kept the previous 12 rows during a pending refresh.
 assert.equal(await rows(),legacy?12:0)
 assert.equal(await hasOwner(),legacy)
 assert(await page.getByText('读取正式岗位数据',{exact:true}).isDisabled())
 await reply(2,false)
 await page.getByLabel('正式岗位统计范围').selectOption('city')
 assert.equal(await rows(),legacy?12:0)
 assert.equal(await hasOwner(),legacy)
 console.log({legacy,width,units:samples.public.all.units,after401:await rows(),ownerVisible:await hasOwner()})
 if(!legacy){
  await reload()
  await reply(3)
  assert((await page.locator('body').innerText()).includes('实际单位 '+samples.public.selectedCity.units))
  await owner()
  await toggle()
  await toggle()
  await owner()
  await reply(4)
  assert.equal(await hasOwner(),false)
  assert(await page.getByText('读取当前单位',{exact:true}).isDisabled())
  await reply(5)
  assert(await hasOwner())
  await reload()
  await page.evaluate(()=>settings.state.clear())
  await reply(6)
  assert.equal(await rows(),0)
  await tap('正式岗位容量与招聘进度')
  await reply(7)
  assert.equal(await rows(),12)
  assert.equal(await hasOwner(),false)
  // 12 rows alone cannot establish city, unique sector coverage or totals.
  for(const [n,kind] of ['wrongCity','duplicate','wrongTotal'].entries()){
   await page.evaluate(kind=>{
    const p=samples.public, rows=p.selectedCitySectors
    window.original=structuredClone(p)
    if(kind==='wrongCity')rows[1].city++
    if(kind==='duplicate')rows[1].sector=rows[0].sector
    if(kind==='wrongTotal')p.all.units++
   },kind)
   await reload()
   await reply(8+n)
   assert.equal(await rows(),0)
   assert.match(await page.getByRole('status').innerText(),/暂不可核实/)
   await page.evaluate(()=>{samples.public=original})
  }
  await reload()
  await reply(11)
  assert.equal(await rows(),12)
  assert(await page.evaluate(()=>document.documentElement.scrollWidth===document.documentElement.clientWidth))
 }
 assert.deepEqual(errors,[])
 await page.close()
}
try{
 await verify(base,320,568,native)
 await verify(fixed,390,844,native)
 for(const [w,h] of [[320,568],[390,844],[1280,800]])await verify(fixed,w,h)
}finally{await browser.close()}
