"""Check Access rejects unauthenticated requests and the exact protected build is live."""
import json,os,re,sys,time,urllib.request,urllib.error,urllib.parse
from guard import NoRedirect,require,HOST
BRANCH='https://preview.'+HOST

def req(base,path,headers):
    op=urllib.request.build_opener(NoRedirect)
    try:
        with op.open(urllib.request.Request(base+path,headers=headers),timeout=15) as f:
            return f.status,f.headers,f.read(4096)
    except urllib.error.HTTPError as z:
        return z.code,z.headers,b''

def main():
    alias,team,sha=sys.argv[1:]
    require(re.fullmatch(r'https://[a-f0-9]{6,32}\.xile-shop\.pages\.dev',alias),'invalid immutable Preview URL')
    require(re.fullmatch(r'[a-z0-9-]+\.cloudflareaccess\.com',team),'invalid Access team')
    require(re.fullmatch(r'[a-f0-9]{40}',sha),'invalid commit')
    creds={'CF-Access-Client-Id':os.environ.get('XILE_PREVIEW_ACCESS_CLIENT_ID',''),'CF-Access-Client-Secret':os.environ.get('XILE_PREVIEW_ACCESS_CLIENT_SECRET','')}
    require(all(creds.values()),'Access preview smoke credentials not configured')
    # Both hostnames must redirect specifically to this Access tenant, not any arbitrary login.
    for base in [alias,BRANCH]:
        ready=False
        for attempt in range(12):
            c,h,_=req(base,'/api/preview-health',{})
            loc=urllib.parse.urlsplit(h.get('Location',''))
            blocked=c in (301,302,303,307,308) and loc.scheme=='https' and loc.hostname==team and '/cdn-cgi/access/login/' in loc.path
            require(c not in (200,201,204),f'{base}: unauthenticated access unexpectedly succeeded')
            c,_,body=req(base,'/api/preview-health',creds) if blocked else (None,None,b'')
            if c==200 and json.loads(body)=={'build':sha,'scope':'isolated-preview-only','databases':3}:
                ready=True
                break
            time.sleep(4)
        require(ready,f'{base}: missing/access unverified/wrong build or incorrect test DB')
    print('Two protected Preview URLs matched the exact commit and three sandbox bindings.')
if __name__=='__main__':
    try:main()
    except (ValueError,OSError,KeyError) as e:sys.exit('Preview not confirmed: '+str(e))
