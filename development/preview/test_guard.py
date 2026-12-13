import copy,unittest
from guard import validate,APPROVED_D1_IDS,production_snapshot

class Guard(unittest.TestCase):
    def setUp(self):
        self.vars={k:{'value':v} for k,v in {'XILE_OWNER_UID':'preview-owner-fixed-no-production','XILE_PREVIEW_MODE':'isolated-preview-only','XILE_PREVIEW_ACCESS_TEAM':'xile-fixture.cloudflareaccess.com','XILE_PREVIEW_ACCESS_AUD':'dc'*32}.items()}
        self.preview={'d1_databases':{k:{'id':v} for k,v in APPROVED_D1_IDS.items()},'env_vars':self.vars}
        self.prod={'d1_databases':{'wallet':{'id':'production-wallet'}}}
        self.data={'name':'xile-shop','subdomain':'xile-shop.pages.dev','production_branch':'main','source':None,
                   'deployment_configs':{'preview':self.preview,'production':self.prod},'canonical_deployment':{'id':'prod-current'}}
        self.app={'type':'self_hosted','self_hosted_domains':['*.xile-shop.pages.dev'],'aud':'dc'*32}
        self.policies=[{'decision':'allow','include':[{'email':{'email':'tester@example.invalid'}}]},{'decision':'non_identity','include':[{'service_token':{'token_id':'only-ci'}}]}]
        self.org={'auth_domain':'xile-fixture.cloudflareaccess.com'}
    def v(self):return validate(self.data,self.app,self.policies,self.org)
    def test_expected(self):self.assertEqual(self.v(),('prod-current','xile-fixture.cloudflareaccess.com'))
    def test_prod_id(self):
        self.prod['d1_databases']['wallet']['id']=APPROVED_D1_IDS['XILE_DB']
        with self.assertRaisesRegex(ValueError,'reused a production ID'):
            self.v()
    def test_unknown_database_id(self):
        self.preview['d1_databases']['XILE_DB']['id']='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
        with self.assertRaisesRegex(ValueError,'not the pinned test database'):
            self.v()
    def test_swapped_database_ids(self):
        self.preview['d1_databases']['XILE_DB']['id']=APPROVED_D1_IDS['XILE_WORLD_DB']
        self.preview['d1_databases']['XILE_WORLD_DB']['id']=APPROVED_D1_IDS['XILE_DB']
        with self.assertRaisesRegex(ValueError,'not the pinned test database'):
            self.v()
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
        for key in ('services','ai_bindings','hyperdrive_bindings','vectorize_bindings',
                    'queue_producers','analytics_engine_datasets','browsers',
                    'mtls_certificates','future_binding_type'):
            with self.subTest(key=key):
                self.preview[key]={'UNAPPROVED':{}}
                try:
                    with self.assertRaisesRegex(ValueError,'unapproved dependency'):
                        self.v()
                finally:
                    self.preview.pop(key)
    def test_empty_optional_binding(self):
        self.preview.update({'services':{},'ai_bindings':None})
        self.assertEqual(self.v(),('prod-current','xile-fixture.cloudflareaccess.com'))
    def test_wrong_audience(self):
        self.vars['XILE_PREVIEW_ACCESS_AUD']['value']='ab'*32
        with self.assertRaises(ValueError):self.v()
    def test_fingerprint_separates_preview_changes_from_production_changes(self):
        baseline=production_snapshot(self.data,'prod-current')
        self.assertRegex(baseline,r'^[a-f0-9]{64}$')
        self.preview['compatibility_flags']=['nodejs_compat']
        self.assertEqual(baseline,production_snapshot(self.data,'prod-current'))
        self.assertNotEqual(baseline,production_snapshot(self.data,'other-deployment'))
        self.prod['d1_databases']['wallet']['id']='different-wallet'
        self.assertNotEqual(baseline,production_snapshot(self.data,'prod-current'))
    def test_fingerprint_is_stable_across_json_key_order(self):
        self.prod['env_vars']={'SECOND':{'value':'two'},'FIRST':{'value':'one'}}
        baseline=production_snapshot(self.data,'prod-current')
        self.prod['env_vars']=dict(reversed(list(self.prod['env_vars'].items())))
        self.assertEqual(baseline,production_snapshot(self.data,'prod-current'))
