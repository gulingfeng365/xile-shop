"""File-only regression checks. No game imports, browser, server or network."""
import json
from pathlib import Path
import runpy
from tempfile import TemporaryDirectory
import unittest


audit = runpy.run_path(str(Path(__file__).with_name("audit-signed-door-areas.py")))
pin = json.loads((audit["ROOT"] / "pin.json").read_bytes())
door = "xlb-yd-bc-03-main-0001-33"
line = "占地 166.3 ㎡ · 2 层 · 总楼面 332.6 ㎡"


class DoorAreaTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path = Path(temp.name) / "cards.json"
        self.data = dict(revision=pin["revision"], manifestDigest=pin["manifestDigest"],
                         cards=[dict(id=door, text=line)])

    def read(self):
        self.path.write_text(json.dumps(self.data), encoding="utf-8")
        return audit["read_cards"](self.path, pin)

    def test_distant_card_and_rounding(self):
        design = dict(frontage=328, depth=292, levels=2, kind="housing", grossM2=328*292*2/576)
        entry = audit["measurement"]("YD-BC-03-D01", design)
        item, = audit["verify_cards"](self.read(), {door: entry})
        self.assertEqual(item["expected"], line)
        self.assertEqual(audit["one_decimal"](1.25), "1.3")
        self.assertEqual(audit["one_decimal"](1.15), "1.1")

    def test_internally_consistent_but_wrong_door_area(self):
        other = "占地 161.7 ㎡ · 2 层 · 总楼面 323.4 ㎡"
        with self.assertRaisesRegex(ValueError, "differs"):
            audit["verify_cards"](self.read(), {door: dict(district="YD-BC-03-D01", expected=other)})

    def test_missing_reference(self):
        with self.assertRaisesRegex(ValueError, "no matching"):
            audit["verify_cards"](self.read(), {})

    def test_duplicate(self):
        self.data["cards"] *= 2
        with self.assertRaisesRegex(ValueError, "duplicate"):
            self.read()

    def test_unknown_fields(self):
        self.data["cards"][0]["extra"] = True
        with self.assertRaisesRegex(ValueError, "invalid"):
            self.read()

    def test_stale_revision_or_digest(self):
        for key in ("revision", "manifestDigest"):
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, "revision"):
                self.data[key] = "unmatched"
                self.read()
            self.data[key] = pin[key]

    def test_wrong_manifest_digest(self):
        with self.assertRaisesRegex(ValueError, "digest"):
            audit["read"]("manifest.json", dict(digest="0"*64))

    def test_wrong_format_or_units(self):
        for key, value in (("major", True), ("unitsPerMetre", 12), ("frame", "other")):
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, "expected YD"):
                audit["require_format"]({**pin, key: value})

    def test_summary_rounding_only(self):
        counts = {g: dict(buildings=1, legacyBuildings=0, footprint=576, gross=1152)
                  for g in audit["GROUPS"]}
        summary = audit["public"](counts)
        summary["housing"]["grossM2"] += 1e-5
        audit["compare"](counts, summary, "district")
        summary["housing"]["grossM2"] += 0.001
        with self.assertRaisesRegex(ValueError, "housing gross"):
            audit["compare"](counts, summary, "district")


if __name__ == "__main__":
    unittest.main()
