#!/usr/bin/env python3
"""Compose #528's unique route and panel on a verified base and refresh the
three module cache keys. Pure local build; no deployment/database operation.
"""
import argparse, base64, gzip, hashlib, json, pathlib, re, subprocess, sys, tempfile

def digest(b):
    return hashlib.sha256(b).hexdigest()

def one(text, old, new):
    assert text.count(old)==1, ('non-unique anchor', old[:80],text.count(old))
    return text.replace(old,new,1)

resource_pattern = re.compile(r'"/([\w.-]+)":"([A-Za-z0-9+/=]+)"')
def assets(source):
    entries=resource_pattern.findall(source)
    assert len(entries)==len(dict(entries)), 'duplicate packed asset'
    return dict(entries)

def unpack(asset):
    return gzip.decompress(base64.b64decode(asset)).decode()

def pack(text):
    return base64.b64encode(gzip.compress(text.encode(),mtime=0)).decode()

# Preserve every previous version suffix; a digest derived from the actual child
# prevents a returning browser's immutable module cache from serving old JS.
def rotate(text,child,child_bytes):
    pattern=re.compile(re.escape(child)+r'\?v=([\w.-]+)')
    anchors=list(pattern.finditer(text))
    assert len(anchors)==1, ('version reference',child,len(anchors))
    old=anchors[0].group()
    new=old+'-catalog-'+digest(child_bytes)[:12]
    return one(text,old,new),old,new

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('source')
    ap.add_argument('target')
    ap.add_argument('ui')
    ap.add_argument('--sha',required=True,help='actual active Worker main SHA-256')
    ap.add_argument('--manifest',required=True)
    args=ap.parse_args()
    src=pathlib.Path(args.source).read_bytes()
    assert digest(src)==args.sha, 'non-exact release input'
    assert pathlib.Path(args.source).resolve()!=pathlib.Path(args.target).resolve()
    original=src.decode()
    pre=assets(original)
    with tempfile.TemporaryDirectory() as temp:
        stage=pathlib.Path(temp)/'r528-stage.mjs'
        packer=pathlib.Path(__file__).parent/'world63-pop-catalog-staffing-r489-patch.py'
        subprocess.run([sys.executable,str(packer),args.source,str(stage),args.ui,'--compose'],check=True)
        provisional=stage.read_text()
    mid=assets(provisional)
    society='city2d-society.js'; city='city2d.js'; page='open-world.html'
    panel='world63-pop-catalog-staffing-ui.js'
    assert set(mid)==set(pre)|{panel}
    assert [k for k in pre if pre[k]!=mid[k]]==[society]
    assert unpack(mid[panel]).encode()==pathlib.Path(args.ui).read_bytes()
    # Actual panel bytes are included in its dynamic-import version. Old loader
    # keys can remain valid for other pilot features, none are rotated here.
    versions={}
    n_society,old,new=rotate(unpack(mid[society]),panel,unpack(mid[panel]).encode())
    versions['society→panel']={'old':None,'new':new,'provisional':old}
    n_city,old,new=rotate(unpack(mid[city]),society,n_society.encode())
    versions['city→society']={'old':old,'new':new}
    n_page,old,new=rotate(unpack(mid[page]),city,n_city.encode())
    versions['HTML→city']={'old':old,'new':new}
    final=provisional
    for name,payload in ((society,n_society),(city,n_city),(page,n_page)):
        final=one(final,'"'+mid[name]+'"','"'+pack(payload)+'"')
    post=assets(final)
    assert set(post)==set(pre)|{panel}
    assert set(k for k in pre if pre[k]!=post[k])=={society,city,page}
    # A reverse replacement of exactly three fields recovers original #528
    # server-side route/admission patch (no unrelated modifications).
    inverse=final
    for name in (society,city,page):
        inverse=one(inverse,'"'+post[name]+'"','"'+mid[name]+'"')
    assert inverse==provisional
    assert all(pre[k]==post[k] for k in pre if k not in {society,city,page})
    # R499 former role gate was a service-side invariant. R500's new
    # transaction guard and all other patch text remain outside this step.
    manifest={'formalDeployment':False,'sourceSha256':digest(src),
      'outputSha256':digest(final.encode()),'originalAssets':len(pre),'newAssets':len(post),
      'changedAssets':{name:{'before':digest(unpack(pre[name]).encode()) if name in pre else None,
                              'after':digest(unpack(post[name]).encode())} for name in (page,city,society,panel)},
      'unchangedAssets':len(pre)-3,'versions':versions}
    with pathlib.Path(args.target).open('x') as f:f.write(final)
    with pathlib.Path(args.manifest).open('x') as f:json.dump(manifest,f,ensure_ascii=False,indent=2);f.write('\n')
    print(json.dumps(manifest,ensure_ascii=False))

if __name__=='__main__':main()
