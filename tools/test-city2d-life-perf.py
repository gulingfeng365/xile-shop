"""Measure rendered city frames and capture all 16 city bearings.

Run with ``node tools/with-society-preview.mjs python tools/test-city2d-life-perf.py``.
The JSON report and screenshots go under LIFE_DIR (default: /tmp/r75).
"""
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import platform
import sys
import time
from playwright.sync_api import sync_playwright


CITY_URL = os.environ['CITY_URL']
SAMPLE_MS = max(1000, int(os.getenv('PERF_SAMPLE_MS', '1500')))
OUT = Path(os.getenv('LIFE_DIR', '/tmp/r75'))
RUN_ID = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
OUT.mkdir(parents=True, exist_ok=True)
REPORT = OUT / f'city2d-life-perf-{RUN_ID}.json'


def read_cgroup_limit(path):
    try:
        value = Path(path).read_text().strip()
        if value == 'max':
            return None
        if path.endswith('cpu.max'):
            quota, period = map(int, value.split())
            return None if quota < 0 else round(quota / period, 3)
        return int(value)
    except (OSError, ValueError, ZeroDivisionError):
        return None


def chromium_pid(browser):
    """Return the local Playwright-launched Chromium PID when available."""
    try:
        proc = browser._impl_obj._connection._transport._proc
        return proc.pid if proc is not None else None
    except AttributeError:
        return None


def process_tree_rss_bytes(root_pid):
    """Sum resident pages for this Chromium process tree using procfs."""
    if not root_pid or not Path('/proc').is_dir():
        return None
    pending = [root_pid]
    seen = set()
    pages = 0
    page_size = os.sysconf('SC_PAGE_SIZE')
    while pending:
        pid = pending.pop()
        if pid in seen:
            continue
        seen.add(pid)
        base = Path('/proc') / str(pid)
        try:
            statm = (base / 'statm').read_text().split()
            pages += int(statm[1])
            children = (base / 'task' / str(pid) / 'children').read_text().split()
            pending.extend(int(child) for child in children)
        except (OSError, ValueError, IndexError):
            continue
    return pages * page_size if pages else None


def percentile(values, fraction):
    if not values:
        return None
    ordered = sorted(values)
    position = (len(ordered) - 1) * fraction
    low = int(position)
    high = min(low + 1, len(ordered) - 1)
    blend = position - low
    return round(ordered[low] * (1 - blend) + ordered[high] * blend, 2)


CAPTURE_SCRIPT = r"""
(() => {
  const capture = { enabled: false, draws: [], heapPeak: null, heapSamples: 0, timer: null };
  Object.defineProperty(window, '__xilePerfCapture', { value: capture });
  const fillRect = CanvasRenderingContext2D.prototype.fillRect;
  CanvasRenderingContext2D.prototype.fillRect = function(...args) {
    if (capture.enabled && this.canvas?.id === 'game' && args[0] === 0 && args[1] === 0 &&
        this.fillStyle === '#264f43') {
      capture.draws.push(performance.now());
    }
    return fillRect.apply(this, args);
  };
})();
"""


def begin_capture(page):
    page.evaluate("""() => {
      const c = window.__xilePerfCapture;
      c.enabled = true;
      c.draws = [];
      c.heapPeak = performance.memory?.usedJSHeapSize ?? null;
      c.heapSamples = c.heapPeak == null ? 0 : 1;
      c.timer = setInterval(() => {
        const used = performance.memory?.usedJSHeapSize;
        if (used == null) return;
        c.heapPeak = Math.max(c.heapPeak ?? 0, used);
        c.heapSamples++;
      }, 200);
    }""")


def end_capture(page):
    return page.evaluate("""() => {
      const c = window.__xilePerfCapture;
      c.enabled = false;
      clearInterval(c.timer);
      const used = performance.memory?.usedJSHeapSize;
      if (used != null) {
        c.heapPeak = Math.max(c.heapPeak ?? 0, used);
        c.heapSamples++;
      }
      const map = document.getElementById('game');
      const number = key => {
        const n = Number(map?.dataset?.[key]);
        return Number.isFinite(n) ? n : null;
      };
      return {
        draws: c.draws.slice(),
        heapPeakBytes: c.heapPeak,
        heapSamples: c.heapSamples,
        visible: {
          people: number('people'),
          visitors: number('visitors'),
          nearbyActors: number('nearby'),
          couriers: number('couriers'),
          queuedVehicles: number('queued')
        },
        yaw: number('yaw'),
        canvas: map ? { width: map.width, height: map.height } : null,
        devicePixelRatio: window.devicePixelRatio
      };
    }""")


def page_metadata(page, mobile):
    return page.evaluate("""mobile => ({
      userAgent: navigator.userAgent,
      viewport: { width: innerWidth, height: innerHeight },
      screen: { width: screen.width, height: screen.height },
      devicePixelRatio,
      hardwareConcurrency: navigator.hardwareConcurrency ?? null,
      mobile,
      touch: navigator.maxTouchPoints > 0
    })""", mobile)


def write_report(report):
    temporary = REPORT.with_suffix('.json.tmp')
    temporary.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
    temporary.replace(REPORT)


def make_measurement(page, browser, report, errors, device, scenario, bearing=None):
    # Give the newly selected view one short settle period before sampling.
    page.wait_for_timeout(250)
    begin_capture(page)
    browser_pid = chromium_pid(browser)
    rss_peak = process_tree_rss_bytes(browser_pid)
    rss_samples = 1 if rss_peak is not None else 0
    started = time.monotonic()
    deadline = started + SAMPLE_MS / 1000
    while time.monotonic() < deadline:
        page.wait_for_timeout(min(200, max(1, int((deadline - time.monotonic()) * 1000))))
        rss = process_tree_rss_bytes(browser_pid)
        if rss is not None:
            rss_peak = max(rss_peak or 0, rss)
            rss_samples += 1
    elapsed_ms = round((time.monotonic() - started) * 1000, 2)
    captured = end_capture(page)
    draw_times = captured.pop('draws')
    intervals = [round(b - a, 3) for a, b in zip(draw_times, draw_times[1:]) if b > a]
    frame_median = percentile(intervals, .5)
    frame_p95 = percentile(intervals, .95)
    if not intervals:
        raise AssertionError(
            f'No rendered city frame intervals captured for {device}/{scenario}; '
            'check the canvas instrumentation and live draw state.'
        )

    screenshot_name = f'{RUN_ID}-{device}-{scenario}'
    if bearing is not None:
        screenshot_name += f'-bearing-{bearing:02d}'
    screenshot_path = OUT / f'{screenshot_name}.png'
    page.screenshot(path=screenshot_path)
    row = {
        'device': device,
        'scenario': scenario,
        'bearing': bearing,
        'elapsedMs': elapsed_ms,
        'sampledDrawFrames': len(draw_times),
        'medianFrameTimeMs': frame_median,
        'p95FrameTimeMs': frame_p95,
        'renderFps': round(len(intervals) * 1000 / elapsed_ms, 2),
        'peakPageJsHeapBytes': captured.pop('heapPeakBytes'),
        'pageJsHeapSamples': captured.pop('heapSamples'),
        'peakChromiumProcessTreeRssBytes': rss_peak,
        'chromiumRssSamples': rss_samples,
        'visible': captured.pop('visible'),
        'canvas': captured.pop('canvas'),
        'devicePixelRatio': captured.pop('devicePixelRatio'),
        'drawYaw': captured.pop('yaw'),
        'screenshot': str(screenshot_path),
        'pageErrors': list(errors)
    }
    row.update(captured)
    report['results'].append(row)
    write_report(report)
    print(json.dumps(row, ensure_ascii=False), flush=True)
    assert not errors, errors
    return row


with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path='/usr/bin/chromium',
        args=['--no-sandbox', '--enable-precise-memory-info']
    )
    report = {
        'runId': RUN_ID,
        'sourceUrl': CITY_URL,
        'sampleDurationMs': SAMPLE_MS,
        'system': {
            'platform': platform.platform(),
            'python': sys.version.split()[0],
            'chromium': browser.version,
            'cpuCountReported': os.cpu_count(),
            'cpuQuotaCores': read_cgroup_limit('/sys/fs/cgroup/cpu.max'),
            'memoryLimitBytes': read_cgroup_limit('/sys/fs/cgroup/memory.max'),
            'browserProcessTreeRssNote': 'RSS sum across Chromium parent and descendants; shared pages may be counted more than once.'
        },
        'results': []
    }
    print(f'ARTIFACT_DIR={OUT}', flush=True)
    print(f'PERF_REPORT={REPORT}', flush=True)

    for mobile in (False, True):
        device = 'mobile-390x844' if mobile else 'desktop-1280x860'
        page = browser.new_page(
            viewport={'width': 390, 'height': 844} if mobile else {'width': 1280, 'height': 860},
            is_mobile=mobile,
            has_touch=mobile
        )
        page.add_init_script(CAPTURE_SCRIPT)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.set_default_timeout(24000)
        page.goto(CITY_URL + '/life')
        page.click('[href="/city2d"]')
        page.wait_for_selector('#pocket')
        page.wait_for_selector('#game')
        runtime = page_metadata(page, mobile)
        report.setdefault('devices', {})[device] = runtime
        if not report.get('runtime'):
            report['runtime'] = runtime
        write_report(report)

        make_measurement(page, browser, report, errors, device, 'ginkgo')
        page.click('#civic')
        society = page.locator('#society')
        society.get_by_role('button', name='招聘', exact=True).click()
        page.select_option('#society section select', '6')
        society.get_by_role('button', name='前往面包房', exact=True).click()
        page.wait_for_selector('#game[data-near="district-0-6"]')
        make_measurement(page, browser, report, errors, device, 'business')

        page.click('#mobility')
        for title in ['轨道交通', '直达杏林广场']:
            page.locator('#transport').get_by_role('button', name=title, exact=True).first.click()
        page.wait_for_selector('#game:not([data-passenger])', timeout=180000)
        make_measurement(page, browser, report, errors, device, 'station')

        page.click('#north')
        page.wait_for_function("document.getElementById('game')?.dataset.yaw === '0'")
        for bearing in range(16):
            if bearing:
                page.click('#turnRight')
                page.wait_for_function(
                    '(target) => document.getElementById("game")?.dataset.yaw === String(target)',
                    arg=bearing
                )
            make_measurement(
                page, browser, report, errors, device,
                'station', bearing
            )
        page.click('#turnRight')
        page.wait_for_function("document.getElementById('game')?.dataset.yaw === '0'")
        page.close()

    browser.close()
    write_report(report)
    print(f'PERF_RESULTS={len(report["results"])}', flush=True)
