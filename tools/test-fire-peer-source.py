"""Static coverage of #60. Only parse source and compile the SELECT with EXPLAIN.

No worker imports, presence rows, requests or game execution.
"""
from pathlib import Path
import re
import sqlite3
import unittest

ROOT = Path(__file__).resolve().parents[1]


def source(path):
    return (ROOT / path).read_text(encoding="utf-8")


worker = source("development/society/worker.mjs")
fire = worker.split("if(at&&command.type==='armory'&&command.op==='fire'){", 1)[1].split("}else if(at&&", 1)[0]
sql, params = fire.split("query(`", 1)[1].split("`,", 1)
params = "".join(params.split(").all()", 1)[0].split())


class FireCandidates(unittest.TestCase):
    def test_catalog_extent_and_player_radius(self):
        specs = source("site/city2d-gear-catalog.js") + source("site/city2d-armory.js")
        ranges = [float(x) for x in re.findall(r"\brange:\s*([0-9.]+)", specs)]
        self.assertGreater(max(ranges), 252)
        self.assertIn(f"maxRange={max(ranges):g},", fire)
        collision = source("development/society/armory-impact.mjs")
        radius = re.search(r"test\(peer,'player',peer.alias,(\d+)\)", collision)[1]
        self.assertIn(f"playerRadius={radius};", fire)
        self.assertIn("if(distance(spot,body)<2)return;", collision)
        self.assertIn("Math.min(1,maxRange/length),pad=playerRadius+1e-6", fire)
        self.assertIn("const ratio=Math.min(1,fireSpec.range/Math.max(1,reach))", source("development/society/armory.mjs"))

    def test_scoping(self):
        self.assertIn("SELECT actor,alias,x,y FROM society_presence", sql)
        self.assertIn("WHERE room=? AND actor<>? AND vehicle=0 AND seen>?", sql)
        self.assertIn("x BETWEEN ? AND ? AND y BETWEEN ? AND ?", sql)
        self.assertIn("(x-?)*(x-?)+(y-?)*(y-?) >= 4", sql)
        self.assertIn("(x-?)*?+(y-?)*? > 0 AND abs((x-?)*?-(y-?)*?) <= ?", sql)
        self.assertIn("ORDER BY (x-?)*?+(y-?)*?", sql)
        self.assertTrue(sql.endswith(",actor LIMIT 64"))
        self.assertIn("Number.isFinite(length)", fire)
        self.assertIn("const {room,x,y}=at", fire)
        self.assertTrue(params.startswith("room,user,Date.now()-3000,"))
        self.assertIn("Math.min(x,endX)-pad,Math.max(x,endX)+pad,Math.min(y,endY)-pad,Math.max(y,endY)+pad", params)
        self.assertTrue(params.endswith("x,x,y,y,x,ux,y,uy,x,uy,y,ux,pad,x,ux,y,uy"))

    def test_other_reads(self):
        other = worker.split("}else if(at&&(command.type==='armory'&&command.op==='surrender'||command.type==='legal'&&command.op==='verbal')){", 1)[1]
        self.assertIn("room,user,Date.now()-3000,x-252,x+252,y-252,y+252", other.split(".all()", 1)[0])

    def test_query_plan_only(self):
        ddl = source("database/migrations/city2d-society.sql")
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        for item in ("TABLE IF NOT EXISTS society_presence", "INDEX IF NOT EXISTS society_nearby ON society_presence"):
            db.execute(re.search("CREATE " + item + r"\([^;]*;", ddl).group())
        db.execute("PRAGMA query_only = ON")
        # Remove the inner min/max argument separators before counting bindings.
        flat = re.sub(r"Math[.](?:min|max)\([xy],end[XY]\)", "bound", params)
        bindings = flat.split(",")
        self.assertEqual(len(bindings), sql.count("?"))
        plan = db.execute("EXPLAIN QUERY PLAN " + sql, (None,) * len(bindings)).fetchall()
        self.assertTrue(any("society_nearby" in row[3] for row in plan), plan)


if __name__ == "__main__":
    unittest.main()
