"""Pin the preview team's current public verification keys into an isolated build."""
import json, re, sys, time, urllib.request
from pathlib import Path
from guard import NoRedirect, require

def normalize(document):
    keys=document.get('keys',[])
    require(isinstance(keys,list) and 1<=len(keys)<=8,'unexpected Access key count')
    reduced=[];seen=set()
    for k in keys:
        require(k.get('kty')=='RSA' and re.fullmatch(r'[A-Za-z0-9_-]{1,128}',k.get('kid','')) and
            re.fullmatch(r'[A-Za-z0-9_-]{128,1024}',k.get('n','')) and
            re.fullmatch(r'[A-Za-z0-9_-]{2,16}',k.get('e','')) and k['kid'] not in seen,'invalid Access public key')
        seen.add(k['kid']);reduced.append({x:k[x] for x in ('kty','kid','n','e')})
    return reduced

if __name__=='__main__':
    team,out=sys.argv[1:]
    require(re.fullmatch(r'[a-z0-9][a-z0-9-]{1,62}\.cloudflareaccess\.com',team),'invalid Access team')
    req=urllib.request.Request('https://'+team+'/cdn-cgi/access/certs',
        headers={'Accept':'application/json','User-Agent':'xile-preview-signing-keys/1.0'})
    with urllib.request.build_opener(NoRedirect).open(req,timeout=20) as resp:
        keys=normalize(json.loads(resp.read(65536)))
    Path(out).write_text(json.dumps({'team':team,'built_at':int(time.time()),'keys':keys},separators=(',',':')))
