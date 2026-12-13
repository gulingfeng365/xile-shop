"""Local disposable release-stage only. Adapt the reviewed M47 lab patch to M45 catalog."""
from pathlib import Path
import sys, json, hashlib,runpy
here=Path(__file__).resolve().parent
lab=here.parent.parent/'lab'
def apply(d):
    d=Path(d).resolve()
    assert d.is_dir() and not d.is_relative_to(here.parent.parent/'production-npc') and not d.is_relative_to(here.parent.parent/'frozen-r12')
    manifest=json.loads((lab/'manifest.json').read_text())
    gate=runpy.run_path(str(lab/'apply.py'))['gate']
    pending={}
    def read(f):return (d/f).read_bytes() if (d/f).is_file() else None
    def sha(b):return hashlib.sha256(b).hexdigest() if b!=None else None
    def put(f,b):
        if b!=read(f):pending[f]=b
    if not read('_labs/story.html'):
        put('_worker.js',gate(read('_worker.js').decode()).encode())
        for f,row in manifest.items():
            if f=='_worker.js':continue
            data=read(f)
            if sha(data)==row['after']:continue
            if f in ('index.html','assembly.html','city-hall.html','elections.html'):
                # Keep the revised government pages exactly as supplied, updating only the public service link.
                src=data.decode()
                for before in ('警方与联邦救援','警务与联邦救援','联邦警务署'):
                    src=src.replace('href="/services">'+before,'href="/services">联邦公共服务')
                put(f,src.encode())
                continue
            assert sha(data)==row['before'],('review before patch',f)
            after=(lab/'delta'/f).read_bytes() if row['after'] else None
            assert sha(after)==row['after']
            put(f,after)
    if read('resource-desk.html') and b'xile-resource-entry' in read('lab-gate-link.js'):
        # R12 owner-only resource ledger is an administration tool, not a public service.
        code=read('lab-gate-link.js').decode()
        a=code.index("   const budget=document.createElement('a');")
        b=code.index('slot.replaceChildren(entry,budget);',a)+len('slot.replaceChildren(entry,budget);')
        put('lab-gate-link.js',(code[:a]+'   slot.replaceChildren(entry);'+code[b:]).encode())
        html=read('lab.html').decode();assert html.count('</header>')==1
        put('lab.html',html.replace('</header>','<p><a id="xile-resource-entry" href="/resource-desk">资源工作台 ↗</a></p></header>').encode())
        account=read('account.html').decode();assert account.count('/lab-gate-link.js?v=m47')==1
        put('account.html',account.replace('/lab-gate-link.js?v=m47','/lab-gate-link.js?v=m47private').encode())
    for f in ('story.html','story-workbench.js','services.css','services.js'):
        assert not pending.get(f,read(f)) and pending.get('_labs/'+f,read('_labs/'+f))
    for f,b in pending.items():
        if b is None:(d/f).unlink()
        else:(d/f).write_bytes(b)
    print('hidden-directory:',len(pending),'changed, moved legacy assets',sorted(f for f,v in pending.items() if v is None))
if __name__=='__main__':apply(sys.argv[1])
