"""Build-mode checks for the actual map, including its secondary headers."""
import base64
from contextlib import redirect_stdout
from io import StringIO
import runpy
from unittest.mock import patch
import gzip
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import unittest

SCRIPT = Path(__file__).resolve().with_name('build-city2d-worker.py')
OWNER = '--world63-owner-rollout'
PILOT = '--world63-motion-pilot-assets'
READ = '--world63-auth-readonly'
PLAY = '--world63-play-fixture'


def unpack(files, name):
    return gzip.decompress(base64.b64decode(files['/' + name], validate=True))


class MapBuildTests(unittest.TestCase):
    def test_shell(self):
        for flags, mode, national in (
            ([], 'data-static-map', False),
            (['--integrated'], '', False),
            (['--integrated', '--national-route-candidate'], '', True),
            ([READ], 'data-world63-auth-readonly', True),
            ([PLAY], 'data-world63-fixture-play', True),
            ([OWNER], 'data-world63-owner-play data-world63-map-loading', True),
            ([OWNER, PILOT], 'data-world63-owner-play data-world63-map-loading data-world63-private-motion-pilot', True),
        ):
            with self.subTest(flags=flags):
                output = subprocess.check_output([sys.executable, SCRIPT, *flags], text=True)
                files = json.loads(output.splitlines()[0].removeprefix('const files = ').removesuffix(';'))
                html = unpack(files, 'open-world.html').decode()
                self.assertEqual(re.findall(r'<body[^>]*>', html), [f'<body {mode}>' if mode else '<body>'])
                self.assertEqual(html.count('data-nation="63"'), int(national))
                self.assertEqual(html.count('data-world63-private-motion-pilot'), int(PILOT in flags))
                self.assertNotIn('/world63-assets/world63-assets/', html)
                self.assertEqual('/world63-assets/city2d.js?' in html, bool({OWNER, READ, PLAY}.intersection(flags)))
                for module in ('private-motion-ui', 'isolated-login-ui', 'isolated-lake-ui', 'confirmed-bus'):
                    self.assertEqual(f'/city2d-{module}.js' in files, PILOT in flags)
                first = html.split('</header>', 1)[0]
                self.assertIn('</header>', html)
                for link in ('world63PhoneLink', 'world63NpcLink', 'world63HomeLink'):
                    marker = f'id="{link}"'
                    self.assertEqual(html.count(marker), int(OWNER in flags))
                    self.assertEqual(first.count(marker), int(OWNER in flags))
                self.assertEqual(html.count('id="world63Loading"'), int(OWNER in flags))
                index = unpack(files, 'city2d-rural-shard-index.js').decode().strip()
                rows = json.loads(index.removeprefix('export const ruralDistrictShards=').removesuffix(';'))
                self.assertGreater(len(rows), 0)
                # Both owner modes activate the runtime loader. Other maps
                # keep the shared index but cannot request district geometry.
                scene = unpack(files, 'city2d.js').decode()
                cache = ('w63owner2-bridge-walk' if OWNER in flags else 'w63play1' if PLAY in flags
                         else 'w63r1' if READ in flags else 'r78')
                self.assertIn('city2d-g102-cabin.js?v=' + cache + "'", scene)
                if PILOT in flags:
                    self.assertIn('city2d-grid.js?v=' + cache + "'", unpack(files, 'city2d-isolated-lake-ui.js').decode())
                self.assertIn('const ruralShardLoader=world63OwnerPlay&&national?createRuralDistrictShardLoader(', scene)
                chunks = {k for k in files if k.startswith('/rural-parcel-shard-')}
                expected = {r['asset'].removeprefix('/world63-assets') for r in rows}
                self.assertEqual(len(expected), len(rows))
                self.assertEqual(chunks, expected if OWNER in flags else set())
                if OWNER in flags:
                    for row in rows:
                        name = row['asset'].removeprefix('/world63-assets/')
                        data = unpack(files, name)
                        self.assertEqual(len(data), row['bytes'])
                        self.assertEqual(hashlib.sha256(data).hexdigest(), row['sha256'])

    def test_dialog_header_stays_unchanged(self):
        original = Path.read_text
        dialog = '<dialog><header>Trip title</header></dialog>'

        def with_dialog(path, *args, **kwargs):
            source = original(path, *args, **kwargs)
            if path.name == 'open-world.html':
                self.assertEqual(source.count('</main>'), 1)
                return source.replace('</main>', '</main>' + dialog)
            return source

        out = StringIO()
        with patch.object(Path, 'read_text', with_dialog), patch.object(sys, 'argv', [str(SCRIPT), OWNER]):
            with redirect_stdout(out), self.assertRaises(SystemExit) as ended:
                runpy.run_path(str(SCRIPT), run_name='__main__')
        self.assertEqual(ended.exception.code, 0)
        files = json.loads(out.getvalue().splitlines()[0].removeprefix('const files = ').removesuffix(';'))
        html = unpack(files, 'open-world.html').decode()
        self.assertEqual(html.count(dialog), 1)
        self.assertEqual(html.count('id="world63NpcLink"'), 1)
        self.assertIn('id="world63NpcLink"', html.split('</header>', 1)[0])

    def test_misplaced_main_header_link_fails_without_output(self):
        original = Path.read_text

        def moved_link(path, *args, **kwargs):
            source = original(path, *args, **kwargs)
            if path.name == 'open-world.html':
                link = re.search(r'<a id="world63NpcLink"[^>]*>.*?</a>', source).group()
                source = source.replace(link, '', 1)
                return source.replace('</main>', '</main><dialog><header>' + link + '</header></dialog>')
            return source

        out = StringIO()
        with patch.object(Path, 'read_text', moved_link), patch.object(sys, 'argv', [str(SCRIPT), OWNER]):
            with redirect_stdout(out), self.assertRaisesRegex(ValueError, 'header marker'):
                runpy.run_path(str(SCRIPT), run_name='__main__')
        self.assertFalse(out.getvalue())

    def test_mixed_modes_fail_without_output(self):
        for flags in ([PILOT], [READ, PILOT], [PLAY, PILOT], [OWNER, PLAY], [READ, OWNER]):
            with self.subTest(flags=flags):
                result = subprocess.run([sys.executable, SCRIPT, *flags], capture_output=True)
                self.assertNotEqual(result.returncode, 0)
                self.assertFalse(result.stdout)
                self.assertIn(b'error:', result.stderr)


if __name__ == '__main__':
    unittest.main()
