"""Wave 1516 ratchet: on a software renderer a settled page draws no Buddy frames.

Google's PageSpeed lab has no graphics card. There, Buddy's WebGL frames were
drawn in software and copied back on the main thread, and his idle loop asked
for one every animation frame, so every inner page where he stood in the
corner kept the main thread about 100% busy for as long as it was open (31 s
of blocking time in the lab). The homepage hid it: its corner has no clear
space, so Buddy is hidden there and does not draw.

This check runs Chromium the way the other browser checks do (SwiftShader, no
graphics card), lets each page settle with no input, and counts the frames
Buddy draws over a quiet window (each frame clears his WebGL canvas once), so
it asserts the behaviour, not a timing. It counts frames, not time, because
the cost is machine-dependent: on 21 Dec 2026 the CI container read 3% busy
with Buddy moving, where this box and Google's lab read about 100%.

Fixed, Buddy draws no frames once settled; broken, he draws every animation
frame. A control run lets Buddy move on the same software renderer, as the
Buddy checks do, and must count many frames, so a green result cannot come
from a counter that sees nothing. The main thread's busy share (DevTools task
clock) is still printed, and still capped, as it catches the fault cheaply on a
machine where software frames are slow.
"""
import argparse
import functools
import http.server
import json
from pathlib import Path
import threading
import time

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--site", type=Path, default=ROOT / "dist/client")
parser.add_argument("--output", type=Path, default=ROOT / "docs/screenshots/wave909/main-thread")
ARGS = parser.parse_args()

PAGES = ("/", "/about/", "/partner-with-landlord/", "/register/investor/")
WIDTHS = (390, 1280)
SETTLE_SECONDS = 3
WINDOW_SECONDS = 4
# Measured at wave 1516 on a two-core box: about 1.0 broken, 0.000 fixed.
QUIET_CEILING = 0.10
# Frames Buddy may draw in the quiet window once settled: one late redraw (a
# resize or placement change) either side. Fixed reads 0; broken reads dozens.
QUIET_FRAMES = 2
# Frames the control must count in the window with Buddy moving (about 60 on a
# two-core box at about 100% busy; a fast runner draws more, not fewer).
CONTROL_FRAMES = 20
CONTROL = ("/about/", 1280)


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=str(ARGS.site.resolve())))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{server.server_address[1]}"

LONG_TASKS = """(() => {
  window.__longTasks = [];
  try {
    new PerformanceObserver((list) => list.getEntries().forEach((entry) => window.__longTasks.push([entry.startTime, entry.duration])))
      .observe({ type: "longtask", buffered: true });
  } catch (error) {}
})()"""
SOFTWARE_MOTION = "window.__buddySoftwareMotion = true;"
# Each Buddy frame clears his canvas once (renderBuddyProjection), as
# site-buddy.py's __buddyDraws counts them.
BUDDY_FRAMES = """(() => {
  window.__buddyFrames = 0;
  for (const Context of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!Context) continue;
    const clear = Context.prototype.clear;
    Context.prototype.clear = function (...args) {
      if (this.canvas && this.canvas.closest && this.canvas.closest('[data-buddy-form]')) window.__buddyFrames++;
      return clear.apply(this, args);
    };
  }
})()"""


def task_seconds(session):
    metrics = {m["name"]: m["value"] for m in session.send("Performance.getMetrics")["metrics"]}
    return metrics["TaskDuration"]


def measure(browser, path, width, control=False):
    mobile = width < 600
    context = browser.new_context(viewport={"width": width, "height": 844 if mobile else 900}, device_scale_factor=1,
                                  is_mobile=mobile, has_touch=mobile, reduced_motion="no-preference")
    # Same origin only: nothing leaves the runner.
    context.route("**/*", lambda route: route.continue_() if route.request.url.startswith(BASE) else route.abort())
    context.add_init_script(LONG_TASKS)
    context.add_init_script(BUDDY_FRAMES)
    if control:
        context.add_init_script(SOFTWARE_MOTION)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    session = context.new_cdp_session(page)
    session.send("Performance.enable")
    try:
        response = page.goto(BASE + path, wait_until="load")
        assert response and response.status == 200, f"{path} did not load"
        # Buddy's renderer is what this guards, so wait until it has loaded
        # (or failed, which the assertion below reports).
        page.wait_for_function(
            "() => ['ready', 'failed'].includes(document.querySelector('[data-buddy-form]')?.dataset.buddyStatus)",
            timeout=45000)
        page.wait_for_timeout(SETTLE_SECONDS * 1000)
        start_task, start_wall = task_seconds(session), page.evaluate("performance.now()")
        start_frames = page.evaluate("window.__buddyFrames")
        page.wait_for_timeout(WINDOW_SECONDS * 1000)
        stop_frames = page.evaluate("window.__buddyFrames")
        stop_task, stop_wall = task_seconds(session), page.evaluate("performance.now()")
        wall = (stop_wall - start_wall) / 1000
        buddy = page.evaluate("""() => { const n = document.querySelector('[data-buddy-form]');
          const actor = n?.closest('[data-buddy-actor]');
          return { status: n?.dataset.buddyStatus, motion: n?.dataset.buddyMotion, renderer: n?.dataset.buddyRenderer || 'graphics card or unknown',
                   shown: actor?.style.visibility === 'visible', failure: n?.dataset.buddyFailure || null }; }""")
        long_tasks = page.evaluate("window.__longTasks")
        window_start = start_wall
        row = {
            "path": path, "width": width, "control": control,
            "quiet_buddy_frames": stop_frames - start_frames,
            "buddy_frames_before_window": start_frames,
            "quiet_busy_share": round((stop_task - start_task) / wall, 3),
            "quiet_window_s": round(wall, 2),
            "quiet_long_tasks_ms": round(sum(d for s, d in long_tasks if s >= window_start)),
            "long_tasks_before_window": {"count": sum(1 for s, _ in long_tasks if s < window_start),
                                         "ms": round(sum(d for s, d in long_tasks if s < window_start))},
            "buddy": buddy, "errors": errors[:3],
        }
        return row
    finally:
        context.close()


rows, failures = [], []
ARGS.output.mkdir(parents=True, exist_ok=True)
started = time.time()
try:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        for width in WIDTHS:
            for path in PAGES:
                where = f"{path} at {width}"
                # One page that times out is reported alone; the rest still run.
                try:
                    row = measure(browser, path, width)
                except Exception as error:  # noqa: BLE001 - reported, then failed
                    failures.append(f"{where}: could not be measured: {str(error).splitlines()[0]}")
                    continue
                rows.append(row)
                print(json.dumps(row), flush=True)
                if row["errors"]:
                    failures.append(f"{where}: page errors {row['errors']}")
                if row["buddy"]["status"] != "ready":
                    failures.append(f"{where}: Buddy's renderer did not load ({row['buddy']}), so this check proved nothing")
                if row["quiet_buddy_frames"] > QUIET_FRAMES:
                    failures.append(f"{where}: Buddy drew {row['quiet_buddy_frames']} frames over {WINDOW_SECONDS} s after the page "
                                    f"settled on a software renderer (at most {QUIET_FRAMES}). Buddy: {row['buddy']}")
                if row["quiet_busy_share"] > QUIET_CEILING:
                    failures.append(f"{where}: the main thread was {row['quiet_busy_share']:.0%} busy over {WINDOW_SECONDS} s "
                                    f"after the page settled (ceiling {QUIET_CEILING:.0%}). Buddy: {row['buddy']}")
        try:
            control = measure(browser, *CONTROL, control=True)
        except Exception as error:  # noqa: BLE001 - reported, then failed
            control = None
            failures.append(f"control: could not be measured: {str(error).splitlines()[0]}")
        if control:
            rows.append(control)
            print(json.dumps(control), flush=True)
        if control and (control["buddy"]["motion"] != "on" or control["quiet_buddy_frames"] < CONTROL_FRAMES):
            failures.append(f"control: with Buddy moving in software on {CONTROL[0]} at {CONTROL[1]} the counter saw "
                            f"{control['quiet_buddy_frames']} frames (floor {CONTROL_FRAMES}), motion "
                            f"{control['buddy']['motion']}; the counter may not see his frames here")
        browser.close()
except Exception as error:  # noqa: BLE001 - reported, then failed
    failures.append(f"suite: {error}")
finally:
    server.shutdown()

report = {"ceiling": QUIET_CEILING, "quiet_frames": QUIET_FRAMES, "control_frames": CONTROL_FRAMES, "settle_s": SETTLE_SECONDS,
          "window_s": WINDOW_SECONDS, "seconds": round(time.time() - started), "pages": rows, "failures": failures}
(ARGS.output / "report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
for failure in failures:
    print("FAIL", failure, flush=True)
print(f"{len(rows)} measurement(s), {len(failures)} failure(s), {report['seconds']} s", flush=True)
raise SystemExit(1 if failures else 0)
