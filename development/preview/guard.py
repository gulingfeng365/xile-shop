"""Cloudflare Pages preflight; never mutates Cloudflare or outputs credentials."""
import hashlib, json, os, re, sys, urllib.request

BASE='https://api.cloudflare.com/client/v4'
PROD_BRANCH='main'
PROJECT='xile-shop'
HOST='xile-shop.pages.dev'
# Individually verified during isolated test-db provisioning. Pin IDs here
# rather than granting the CI credential any D1 API read/query permission.
# The Preview Worker independently verifies each database's synthetic marker.
APPROVED_D1_IDS={
    'XILE_DB':'033de2d5-c677-4ca8-a75e-e839cef22939',          # xile-preview-accounts
    'XILE_WORLD_DB':'213ad5da-6669-42cc-8b7d-252f9783927d',    # xile-preview-world
    'XILE_ELECTION_DB':'0856325e-3d9f-41cf-aba9-ebecf9e2c6f0', # xile-preview-elections
}
UUID=re.compile(r'[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\Z')
# The D1 map and four environment variables are checked separately below.
# Reject other populated keys, including future or undocumented binding types.
PREVIEW_CONFIG_KEYS={
    'd1_databases','env_vars','always_use_latest_compatibility_date',
    'build_image_major_version','compatibility_date','compatibility_flags',
    'fail_open','limits','placement','usage_model','wrangler_config_hash',
}
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs): return None

def require(ok,msg):
    if not ok: raise ValueError(msg)

def production_snapshot(p, canonical_id):
    # CI stores only the digest, not the API response or production variable values.
    payload=json.dumps({
        'canonical_id':canonical_id,
        'config':p['deployment_configs']['production'],
    },sort_keys=True,separators=(',',':'),allow_nan=False)
    return hashlib.sha256(payload.encode('utf-8')).hexdigest()

def validate(p, app, policies, org):
    require(p.get('name')==PROJECT and p.get('subdomain')==HOST,'unexpected project')
    require(p.get('production_branch')==PROD_BRANCH and not p.get('source'),'project is not the expected direct-upload project')
    cfg=p['deployment_configs']
    prod={x['id'] for x in cfg['production']['d1_databases'].values()}
    prev=cfg['preview']; d=prev['d1_databases']
    require(set(d)==set(APPROVED_D1_IDS),'preview must have exactly three independent D1 bindings')
    for k,v in d.items():
        ident=v.get('id');require(UUID.fullmatch(ident or '') and ident not in prod,'preview database reused a production ID')
        require(ident==APPROVED_D1_IDS[k],'preview database is not the pinned test database for this binding')
    require(len({x['id'] for x in d.values()})==3,'preview IDs must be distinct')
    require(
        all(value is None or value == {} or value == []
            for key,value in prev.items() if key not in PREVIEW_CONFIG_KEYS),
        'preview contains an unapproved dependency or configuration',
    )
    e=prev.get('env_vars',{})
    require(set(e)=={'XILE_OWNER_UID','XILE_PREVIEW_MODE','XILE_PREVIEW_ACCESS_TEAM','XILE_PREVIEW_ACCESS_AUD'},'preview environment is not the isolated allowlist')
    require(e['XILE_OWNER_UID']['value']=='preview-owner-fixed-no-production' and e['XILE_PREVIEW_MODE']['value']=='isolated-preview-only','wrong preview flags')
    domains=app.get('self_hosted_domains') or [app.get('domain','')]
    require(domains==['*.'+HOST] and app.get('type')=='self_hosted','Access app must cover all preview aliases and hashes, and not the bare production host')
    require(app.get('aud') and e['XILE_PREVIEW_ACCESS_AUD']['value']==app['aud'],'preview Access audience differs')
    team=e['XILE_PREVIEW_ACCESS_TEAM']['value']
    require(re.fullmatch(r'[a-z0-9][a-z0-9-]{1,62}\.cloudflareaccess\.com',team) and org.get('auth_domain') in (team,'https://'+team),'preview Access team not verified')
    require(policies and any(q.get('decision')=='allow' for q in policies),'no user allow policy')
    require(any(q.get('decision')=='non_identity' for q in policies),'no approved CI service policy')
    for q in policies:
        require(q.get('decision') in ('allow','non_identity','deny'),'policy may bypass Access')
        if q.get('decision')=='allow':
            require(q.get('include') and all(set(i)=={'email'} for i in q['include']),'only explicit tester email identities may be allowed')
        if q.get('decision')=='non_identity':
            require(q.get('include') and all(set(i)=={'service_token'} for i in q['include']),'only named test tokens may use service auth')
    can=p.get('canonical_deployment')
    require(can and can.get('id'),'could not pin production deployment')
    return can['id'],team

def main():
    require(os.environ.get('GITHUB_REF')=='refs/heads/preview' and os.environ.get('GITHUB_EVENT_NAME') in ('push','workflow_dispatch'),'ref or event is not preview')
    a=os.environ.get('CLOUDFLARE_ACCOUNT_ID','');access=os.environ.get('XILE_PREVIEW_ACCESS_APP_ID','')
    token=os.environ.get('CLOUDFLARE_API_TOKEN','')
    require(re.fullmatch('[a-f0-9]{32}',a) and UUID.fullmatch(access or '') and token,'protected preview deploy secrets are not configured')
    root='/accounts/'+a
    def read(path):
        req=urllib.request.Request(BASE+root+path,headers={'Authorization':'Bearer '+token,'Accept':'application/json'})
        with urllib.request.build_opener(NoRedirect).open(req,timeout=20) as f:
            out=json.load(f)
        require(out.get('success') and out.get('result') is not None,'Cloudflare refused a read-only preflight')
        info=out.get('result_info') or {}
        require(info.get('total_pages',1)<=1,'unexpected preflight pagination')
        return out['result']
    p=read('/pages/projects/'+PROJECT)
    app=read('/access/apps/'+access)
    policies=read('/access/apps/'+access+'/policies?per_page=100')
    org=read('/access/organizations')
    canonical_id,team=validate(p,app,policies,org)
    out=production_snapshot(p,canonical_id)
    if len(sys.argv)>1: require(out==sys.argv[1],'production deployment or configuration changed during preview deployment')
    with open(os.environ['GITHUB_OUTPUT'],'a') as f:
        f.write(f'production={out}\naccess_team={team}\n')
if __name__=='__main__':
    try: main()
    except (ValueError,KeyError,TypeError,OSError,AttributeError) as e:
        sys.exit('Preview preflight stopped: '+str(e))
