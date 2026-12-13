"""Use against a disposable copy of M45-catalog or R12, not a production directory."""
from pathlib import Path
from hashlib import sha256
import sys
here=Path(__file__).resolve().parent
base=Path(sys.argv[1]).resolve()
def one(s,a,b):
    if s.count(a)!=1: raise ValueError(f'Expected one anchor: {a}')
    return s.replace(a,b,1)
def guard(s,h):
    if sha256(s.encode()).hexdigest()!=h: raise ValueError('Unexpected source, refusing to overwrite.')
def read(f): return (base/f).read_text()
worker=read('_worker.js')
start=worker.index('// api/assembly.js')
end=worker.index('\n',worker.index('const onRequestExtra_assembly_post=',start))
guard(worker[start:worker.index('const onRequestExtra_assembly_post=',start)].strip(),'9079caedb3b14b80d36f9d7d0e51bcf0590fbe8bf92ae3361eecf95f39f6851b')
worker=worker[:start]+(here/'assembly-api.inc').read_text().rstrip()+worker[end:]
guard(read('assembly.js'),'1e8a6b55c9a431a19ef17653e8800e62753bb367eaaf31065d7b862aeeac11a0')
doc=read('assembly.html')
doc=doc[:doc.index('  <header class="as-hero" id="proposal-board">')]+(here/'archive.inc').read_text()
doc=one(doc,'另可参与站内议案表决','查阅历史议案')
doc=one(doc,'站内议案 ↓','历史议案 ↓')
doc=one(doc,'/assembly.js?v=20261213a','/assembly.js?v=archive1')
doc=one(doc,'/assembly-notice.js?v=1','/assembly-notice.js?v=archive1')
hall=read('city-hall.html')
hall=one(hall,'/city-hall.js?v=m40','/city-hall.js?v=archive1')
hall=one(hall,'各级议会与公共议案','各级议会与历史议案')
hall=one(hall,'<h2>议会公告</h2>','<h2>历史议案</h2>')
a=hall.index('<p id="assembly-status" role="status">')
b=hall.index('</p>',a)
hall=hall[:a]+'<p><a href="/assembly#proposal-board">查阅历史记录 ↗</a></p><p id="assembly-status" role="status">旧议案仅供查阅。'+hall[b:]
js=read('city-hall.js')
guard(js,'eb365f52a9d59b2bc68144e362e3fdf2383c5acfe5e07c2597d1efebe2d7bd9c')
js=one(js,"const proposals = data.proposals.filter(p => p.stage === 'open');","if (data.readOnly !== true || data.proposals.some(p => p.stage !== 'archived')) throw Error();\n      const proposals = data.proposals;")
a=js.index('      const now = Date.parse')
b=js.index('      items.hidden',a)
js=js[:a]+"""      proposals.forEach(p => add(p, '只读', 'proposals'));
      policies.forEach(p => add(p, '有效期内', 'policies'));
      status.textContent = '历史议案 ' + proposals.length + ' 项　·　有效期内的历史政策 ' + policies.length + ' 项';
"""+js[b:]
js=js.replace('全站议会记录','历史议案').replace('无法读取议会记录','无法读取历史议案')
notice=read('assembly-notice.js').replace('联邦议会政策生效','历史政策有效期内').replace('联邦议会公告','历史公告有效期内').replace('正在生效的联邦议会政策','有效期内的历史政策')
for name,s in {'_worker.js':worker,'assembly.html':doc,'assembly.js':(here/'assembly.js').read_text(),'city-hall.html':hall,'city-hall.js':js,'assembly-notice.js':notice}.items():
    (base/name).write_text(s)
    print(name,sha256(s.encode()).hexdigest())
