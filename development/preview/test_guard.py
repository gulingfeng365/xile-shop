import copy,unittest
from guard import validate,NAMES

class Guard(unittest.TestCase):
    def setUp(self):
        self.ids=['a'*8+'-aaaa-aaaa-aaaa-'+'a'*12,'b'*8+'-bbbb-bbbb-bbbb-'+'b'*12,'c'*8+'-cccc-cccc-cccc-'+'c'*12]
        self.vars={k:{'value':v} for k,v in {'XILE_OWNER_UID':'preview-owner-fixed-no-production','XILE_PREVIEW_MODE':'isolated-preview-only','XILE_PREVIEW_ACCESS_TEAM':'xile-fixture.cloudflareaccess.com','XILE_PREVIEW_ACCESS_AUD':'dc'*32}.items()}
        self.preview={'d1_databases':{k:{'id':self.ids[i]} for i,k in enumerate(NAMES)},'env_vars':self.vars}
        self.prod={'d1_databases':{'wallet':{'id':'production-wallet'}}}
        self.data={'name':'xile-shop','subdomain':'xile-shop.pages.dev','production_branch':'main','source':None,
                   'deployment_configs':{'preview':self.preview,'production':self.prod},'canonical_deployment':{'id':'prod-current'}}
        self.app={'type':'self_hosted','self_hosted_domains':['*.xile-shop.pages.dev'],'aud':'dc'*32}
        self.policies=[{'decision':'allow','include':[{'email':{'email':'tester@example.invalid'}}]},{'decision':'non_identity','include':[{'service_token':{'token_id':'only-ci'}}]}]
        self.inv={i:n for i,n in zip(self.ids,NAMES.values())};self.org={'auth_domain':'xile-fixture.cloudflareaccess.com'}
    def v(self):return validate(self.data,self.app,self.policies,self.inv,self.org)
    def test_expected(self):self.assertEqual(self.v(),('prod-current','xile-fixture.cloudflareaccess.com'))
    def test_prod_id(self):
        self.prod['d1_databases']['wallet']['id']=self.ids[0]
        with self.assertRaises(ValueError):self.v()
    def test_access_bare(self):
        self.app['self_hosted_domains'].append('xile-shop.pages.dev')
        with self.assertRaises(ValueError):self.v()
    def test_bypass(self):
        self.policies.append({'decision':'bypass'})
        with self.assertRaises(ValueError):self.v()
    def test_everyone(self):
        self.policies[0]['include']=[{'everyone':{}}]
        with self.assertRaises(ValueError):self.v()
    def test_other_branch(self):
        self.data['production_branch']='preview'
        with self.assertRaises(ValueError):self.v()
    def test_extra_binding(self):
        self.preview['services']={'LEGACY_PRODUCTION':{}}
        with self.assertRaises(ValueError):self.v()
    def test_wrong_audience(self):
        self.vars['XILE_PREVIEW_ACCESS_AUD']['value']='ab'*32
        with self.assertRaises(ValueError):self.v()
