"""Tests exact historical offline fixture schema, never the live database."""
from pathlib import Path
import os
import sqlite3
import unittest

HERE = Path(__file__).resolve().parent
PINNED_MAIN_SITE = Path(os.environ.get('XILE_CIVIC_BASELINE_SITE', HERE.parents[3] / 'site'))
BASELINE_LIVE = Path(os.environ.get('XILE_CIVIC_SCHEMA', HERE.parents[2] / 'elections/server/schema.sql'))
WORLD = 1_735_689_600_000  # 2025-01-01T00:00:00Z, fabricated clock.
ADULT = 631_152_000_000
YOUTH = 1_483_228_800_000
UPS = [('F',500,150),('S',250,100),('C',150,50),('D',50,20)]

class Fixture(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(':memory:')
        self.db.executescript('PRAGMA foreign_keys=ON; CREATE TABLE mock_clock(world_ms); '
                              'CREATE VIEW xile_world_now AS SELECT world_ms FROM mock_clock;')
        self.db.execute('INSERT INTO mock_clock VALUES (?)',(WORLD,))
        self.db.executescript((HERE/'../../civic/charter.test-schema.sql').read_text())
        self.db.executemany('INSERT INTO cc_district VALUES (?,?,?)',[(d,d//2,d//4) for d in range(8)])
        self.db.executemany('INSERT INTO cc_scope VALUES (?,?,?,?,?)',[
            (f'{letter}{r}',t,r,seats,reserved)
            for t,(letter,seats,reserved) in enumerate(UPS) for r in range(1<<t)])
        self.db.execute('INSERT INTO cc_charter VALUES (1,?,?,?,?,?,0)',(WORLD,WORLD+1000,WORLD+2000,'fixture','fiction'))

    def tearDown(self):
        self.db.close()

    def person(self, cid, district=7, rights=15, birth=ADULT, alive=1, tier='political',channel='npc'):
        self.db.execute('INSERT INTO cc_people VALUES (?,?,?,?,?,?,?,?,?)',
                        (cid,f'PERSON:{cid}',channel,birth,alive,tier,district,rights,district*16))

    def roll(self, scope,cid):
        self.db.execute('INSERT INTO cc_roll VALUES (?,?)',(scope,cid))

    def seal(self):
        self.db.execute('UPDATE cc_charter SET sealed=1')

    def tick(self,world):
        self.db.execute('UPDATE mock_clock SET world_ms=?',(world,))

    def nomination(self,cid,scope,slate,rank):
        self.db.execute('INSERT INTO cc_lists VALUES (?,?,?,?)',(cid,scope,slate,rank))

    def receipt(self,cid,scope,req,party,independent):
        self.db.execute('INSERT INTO cc_request VALUES (?,?,?,?,?,?)',(f'PERSON:{cid}',cid,scope,req,party,independent))

    def test_territory_and_rights_with_npc_and_synthetic_player(self):
        self.person('NPC')
        self.person('PLAYER',district=0,rights=9,tier='player',channel='player_fixture')
        for scope in ('F0','S1','C3','D7'):
            self.roll(scope,'NPC')
        for scope in ('S0','C2','D6'):
            with self.assertRaisesRegex(sqlite3.IntegrityError,'not eligible'): self.roll(scope,'NPC')
        self.roll('F0','PLAYER')
        self.roll('D0','PLAYER')
        for scope in ('S0','C0','D1'):
            with self.assertRaisesRegex(sqlite3.IntegrityError,'not eligible'): self.roll(scope,'PLAYER')

    def test_population_tier_youth_and_inactive_are_out_of_roll(self):
        self.person('BG',tier='background'); self.person('YOUNG',birth=YOUTH); self.person('DEAD',alive=0)
        for cid in ('BG','YOUNG','DEAD'):
            with self.assertRaisesRegex(sqlite3.IntegrityError,'not eligible'): self.roll('F0',cid)
        self.person('NPC')
        self.roll('F0','NPC')
        self.seal()
        with self.assertRaisesRegex(sqlite3.IntegrityError,'not eligible|immutable'): self.roll('D7','NPC')

    def test_one_nomination_existing_term_and_exact_office_lanes(self):
        for cid in ('I','P','CURRENT'):
            self.person(cid)
            self.roll('D7',cid)
            self.roll('F0',cid)
        self.nomination('I','D7',-1,1)
        self.nomination('P','D7',0,1)
        with self.assertRaisesRegex(sqlite3.IntegrityError,'UNIQUE constraint'): self.nomination('I','F0',-1,1)
        self.db.execute("INSERT INTO cc_incumbent VALUES ('CURRENT','F0')")
        with self.assertRaisesRegex(sqlite3.IntegrityError,'candidate not eligible'): self.nomination('CURRENT','D7',1,1)
        self.seal(); self.tick(WORLD+2000)
        for invalid in (('D7','I',1,21),('D7','P',0,31),('D7','I',0,1),('F0','I',1,1)):
            with self.assertRaisesRegex(sqlite3.IntegrityError,'unauthorized office'):
                self.db.execute('INSERT INTO cc_award VALUES (\'scenario\',?,?,?,?)',invalid)
        self.db.execute("INSERT INTO cc_award VALUES ('scenario','D7','I',1,20)")
        self.db.execute("INSERT INTO cc_award VALUES ('scenario','D7','P',0,30)")
        self.assertEqual(self.db.execute('SELECT count(*) FROM cc_award').fetchone(),(2,))

    def test_frozen_clock_same_jurisdiction_and_once_only_receipt(self):
        for cid in ('I','J','V'):
            self.person(cid)
            self.roll('F0',cid)
            self.roll('D7',cid)
        self.nomination('I','D7',-1,1)
        self.nomination('J','F0',-1,1)
        self.seal()
        with self.assertRaisesRegex(sqlite3.IntegrityError,'clock or franchise'):
            self.receipt('V','D7','too-soon',0,'I')
        self.tick(WORLD+1000)
        with self.assertRaisesRegex(sqlite3.IntegrityError,'not an independent here'):
            self.receipt('V','D7','wrong-scope',0,'J')
        self.receipt('V','D7','first',0,'I')
        with self.assertRaisesRegex(sqlite3.IntegrityError,'UNIQUE constraint'):
            self.receipt('V','D7','second',0,'I')
        self.assertEqual(self.db.execute('SELECT count(*) FROM cc_box').fetchone(),(1,))
        self.assertEqual(self.db.execute('SELECT count(*) FROM cc_receipt').fetchone(),(1,))

class RuntimeIntegrationAudit(unittest.TestCase):
    def test_actual_production_schema_exposes_only_generic_elections(self):
        db=sqlite3.connect(':memory:')
        db.executescript(BASELINE_LIVE.read_text())
        cols=lambda t:{r[1] for r in db.execute(f'PRAGMA table_info({t})')}
        tables={row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        self.assertEqual(cols('civic_roll'),{'election_id','user_id'})
        self.assertEqual(cols('civic_elections'),{'id','title','kind','opens_at','closes_at'})
        self.assertEqual(cols('civic_ballots'),{'election_id','nonce','option_id'})
        self.assertFalse(any(any(tag in table for tag in ('chamber','seat','incumbent','district','candidate')) for table in tables))
        db.close()

    def test_current_public_page_is_configuration_not_a_chamber_result(self):
        raw=(PINNED_MAIN_SITE/'assembly.html').read_text()
        for tier,(letter,seats,reserved) in zip(('federal','state','city','district'),UPS):
            self.assertIn(f'data-tier="{tier}" data-seats="{seats}" data-reserved="{reserved}"',raw)
        self.assertIn('非选举结果',raw)
        self.assertIn('分级参选资格尚未开放核验',raw)

if __name__ == '__main__':
    unittest.main(verbosity=2)
