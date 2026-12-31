import unittest

from basin_check import check_network


def fixture():
    return {
        "rivers": [
            {"id": "R1", "downstream": "sea", "path": [[0, 0, 4], [1, 0, 2], [3, 0, 0]]},
            {"id": "R1.1", "downstream": "R1", "path": [[0, 1, 5], [1, 0, 2]]},
        ],
        "lakes": [["Lake", 2, 2, 1, 1, "test"]],
    }


class BasinCheckTests(unittest.TestCase):
    def test_accepts_descending_connected_river_and_tributary(self):
        result = check_network(fixture())
        self.assertTrue(result["ok"], result["errors"])
        self.assertEqual(result["summary"]["riverCount"], 2)
        self.assertEqual(result["summary"]["connectedToSeaCount"], 2)
        self.assertEqual(result["summary"]["riverPairIntersectionCount"], 1)

    def test_reports_uphill_segment(self):
        data = fixture()
        data["rivers"][0]["path"][1][2] = 5
        result = check_network(data)
        self.assertIn("non-descending-segment", {item["code"] for item in result["errors"]})

    def test_reports_downstream_cycle(self):
        data = fixture()
        data["rivers"][0]["downstream"] = "R1.1"
        result = check_network(data)
        self.assertIn("downstream-cycle", {item["code"] for item in result["errors"]})

    def test_reports_tributary_gap(self):
        data = fixture()
        data["rivers"][1]["path"][-1] = [1, 0.1, 2]
        result = check_network(data)
        self.assertIn("tributary-parent-gap", {item["code"] for item in result["errors"]})

    def test_reports_unlinked_crossing(self):
        data = {
            "rivers": [
                {"id": "A", "downstream": "sea", "path": [[0, 0, 4], [2, 2, 0]]},
                {"id": "B", "downstream": "sea", "path": [[0, 2, 4], [2, 0, 0]]},
            ],
            "lakes": [],
        }
        result = check_network(data)
        self.assertIn("unlinked-river-crossing", {item["code"] for item in result["errors"]})

    def test_reports_self_intersection(self):
        data = {
            "rivers": [
                {"id": "R", "downstream": "sea", "path": [[0, 0, 5], [2, 2, 4], [0, 2, 3], [2, 0, 2]]}
            ],
            "lakes": [],
        }
        result = check_network(data)
        self.assertIn("self-intersecting-river", {item["code"] for item in result["errors"]})

    def test_reports_invalid_lake_extent(self):
        data = fixture()
        data["lakes"][0][3] = 0
        result = check_network(data)
        self.assertIn("invalid-lake-extent", {item["code"] for item in result["errors"]})


if __name__ == "__main__":
    unittest.main()
