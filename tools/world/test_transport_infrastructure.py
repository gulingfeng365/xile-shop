"""Focused regression for crossing metadata on generated urban rail and bus."""
from pathlib import Path
import sys
import unittest
from types import SimpleNamespace

from scipy.spatial import cKDTree
from shapely.geometry import GeometryCollection

sys.path.insert(0, str(Path(__file__).resolve().parent))
from transport import infrastructure_counts


class InfrastructureCountsTest(unittest.TestCase):
    def test_route_crossing_a_river_and_steep_cell_is_annotated(self):
        track = [[0, 0], [1, 0], [2, 0]]
        grid = [
            {'slopeDeg': 0},
            {'slopeDeg': 24},
            {'slopeDeg': 8},
        ]
        nearest = cKDTree([[0, 0], [1, 0], [2, 0]])
        surface = SimpleNamespace(streams=[
            {'path': [[1, -1, 14], [1, 1, 8]]},
        ])

        bridges, tunnels, _ = infrastructure_counts(
            track, grid, surface, nearest, GeometryCollection()
        )

        self.assertEqual(bridges, 1)
        self.assertEqual(tunnels, 1)


if __name__ == '__main__':
    unittest.main()
