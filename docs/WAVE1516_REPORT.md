# Wave 1516 report (briefed as C-1218-2, build B): inner pages stop keeping the main thread busy

## In plain words
Google's test machine has no graphics card, so it draws Buddy, the 3D helper, with its ordinary processor, and every picture of him holds up the page for about a twentieth of a second. On the inner pages Buddy stands in the corner gently moving all the time, so the page was held up almost without a break; on the homepage there is no room for him in the corner, so he is hidden there and the homepage was fine.

The fix: on a machine that draws in software (no graphics card), Buddy now stands still between changes, exactly as he already does for visitors who ask their device for reduced motion. On any phone or laptop with a graphics card nothing changes.

## Cause, by measurement (base `7e50715`, this box's Chromium, no graphics card)
- Method: a Chrome DevTools Protocol trace of the renderer main thread (`CrRendererMain`), top-level tasks counted directly, for the first 15 s and a quiet 5 s window after 5 s more of settling. Cross-checked with a `PerformanceObserver('longtask')`; the two agree to within a few tasks. The trace was chosen because it also says what is inside each task.
- Inside the long tasks on `/about/` (desktop, first 15 s): 13.8 s of 14.5 s is `GLES2::ReadPixels` inside the compositor commit (`LayerTreeHost::DoUpdateLayers`): a WebGL canvas copied back to the main thread every frame. Lighthouse files this under "Other", which matches the 31.1 s of "Other" Google reported. The only WebGL canvas is Buddy's (`buddy-3d`), drawn by his idle loop in `buddy-3d-controller.tsx`.
- Switch-off on `/about/` desktop (busy share of the quiet window): base 1.006; WebGL refused 0.000; reduced motion 0.000; `premultipliedAlpha` and `preserveDrawingBuffer` changed 0.996 (not the cause); antialiasing off 0.995 busy with no task over 50 ms (cheaper frames, same busy thread). Restored, it comes back (the ratchet's control run, every run).
- The leads: with WebGL refused, the "On this page" menu and the page inspector were still running and the page was 0.000 busy once settled, so neither causes sustained work. The homepage differs because Buddy's corner there has no clear space (`data-buddy-corner-state="no-clear-space"`), so he is hidden and does not draw; `/register/investor/` at 390 is the same.

## The fix
- `src/components/buddy/buddy-software-render.js`: names a software WebGL renderer (SwiftShader, llvmpipe, softpipe, lavapipe, software rasterizer, Microsoft Basic Render). An unknown name counts as a graphics card, so nothing changes.
- `buddy-3d.js` reports `software` and `holdStill` from its own context (in the lazy chunk, which kept the homepage's JavaScript inside its 780000 byte allowance: 779357 at base, 779923 now). `buddy-3d-controller.tsx` routes every start of motion through one `holdsStill`, the reduced-motion path plus `holdStill`. `data-buddy-renderer="software"` is set for the checks; nothing a visitor sees.
- `Assumed (21 Dec 2026):` on a machine with no graphics card Buddy holds still between changes (frozen at the first frame of his current action, as with reduced motion, redrawn when his form, action or placement changes) instead of idling. That is the least visible option that stops the sustained work: a lower frame rate still leaves long tasks, and antialiasing off changes his edges and still keeps the thread 99% busy.

## Before and after (this box, 1x CPU, 15 s from navigation; quiet = 5 s window after 20 s)
| Page | Width | Long tasks first 15 s, before | after | Busy share once settled, before | after |
|---|---|---|---|---|---|
| `/` | 390 | 3, 440 ms | 3, 427 ms | 0.000 | 0.000 |
| `/about/` | 390 | 229, 14603 ms | 3, 446 ms | 1.001 | 0.000 |
| `/partner-with-landlord/` | 390 | 220, 14522 ms | 2, 338 ms | 1.005 | 0.000 |
| `/register/investor/` | 390 | 1, 137 ms | 1, 170 ms | 0.000 | 0.000 |
| `/` | 1280 | 3, 322 ms | 4, 451 ms | 0.000 | 0.000 |
| `/about/` | 1280 | 219, 14590 ms | 4, 499 ms | 1.007 | 0.000 |
| `/partner-with-landlord/` | 1280 | 219, 14533 ms | 2, 331 ms | 0.997 | 0.000 |
| `/register/investor/` | 1280 | 222, 14557 ms | 3, 403 ms | 1.002 | 0.000 |

At 4x CPU slowdown, 390: `/about/` before 158 long tasks, 14117 ms, settled busy 1.009; after 9, 1389 ms, 0.000. The homepage, unchanged code, read 2995 to 3745 ms before and 2793 to 3902 ms after over three runs each (run to run spread on a two-core box).

## The ratchet and its mutation proof
`scripts/site-main-thread.py`, in the `focused` job (never skipped by the scope rule; skipped only for historical `source_ref` content, like the Buddy placement check). Chromium with SwiftShader as the other checks; `/`, `/about/`, `/partner-with-landlord/`, `/register/investor/` at 390 and 1280; waits for Buddy's renderer, settles 3 s, then over 4 s counts the frames Buddy draws (each clears his canvas once) and reads the DevTools task clock. Fails if Buddy draws more than 2 frames, above 10% busy, or if Buddy's renderer did not load. A control run lets Buddy move on the same renderer and must count at least 20 frames, so a green cannot come from a blind counter. Frames, not time, are the assertion because the cost depends on the machine (after the first push, below). On this box broken draws 62 to 65 frames at 0.999 to 1.002 busy, fixed 0 frames at 0.000 to 0.001; the control draws 62 to 64.
- Fix reverted (`holdStill` forced false): red. With the busy-share ratchet, three runs, 5 failures each (`/about/` and `/partner-with-landlord/` at both widths, `/register/investor/` at 1280), and base `7e50715` the same 5. With the frame count, at `82fc682`, two runs, 10 failures each: the same 5 pages on frames and on busy share.
- Fix: green every run, eight with the busy-share ratchet and two with the frame count at `82fc682` (0 frames on every page row; control 64 and 62 frames).

## Existing checks touched or reasoned about
- `scripts/site-buddy.py`: its journeys pin Buddy's motion (ambient scenes, the animated showcase). Without a change 4 of 38 failed on the fix (`ambient-companion` and `services-only-showcase-keyboard`, both widths). Its init script now sets `window.__buddySoftwareMotion = true`, so it keeps guarding what a visitor with a graphics card sees: 38 of 38 at base, 38 of 38 on the fix.
- `scripts/wave412-screenshots.py`: failed on the fix, `platform @ 1280`, the "Property" pill "changed during three viewport captures". Cause: after the scroll Buddy flies to his slot across the pill; the 100% busy base page slowed the captures enough to hide the race. The capture now waits for Buddy to land (at most 4 s). Edited gate: base pass, fix pass twice; unedited gate: base pass, fix fail twice.
- `.github/workflows/deploy.yml`: the new node test joins the Buddy node test step; the ratchet joins the `focused` job. Job names unchanged.
- `scripts/deploy-scope.test.mjs`: the new files listed (Buddy and shared). The rule itself is unchanged; both new files already run the Buddy checks.
- `scripts/site-buddy-placement.py`: its "motion off while suspended" assertions (the Site menu, the partner dialog, and `buddy_corner_checks.py`'s no clear space) would pass whatever happened once motion was always off on the runner, so it now sets the same flag as `site-buddy.py` (after the fresh read, below). `buddy_corner_checks.py` is imported only by these two scripts, and both set the flag.
- Read, no change: `wave909-experience.py` (its About "On this page" check is the 18 Dec flake; it now runs on a quiet page), `site-motion-pricing.py` (byte allowance, above), `site-performance.py` (not in the workflow).

## Local results (this box's Chromium, not the CI container)
Static build and postbuild exit 0. Node: publish-faq 10/10, FAQ validate ok, deploy-scope 5/5, Buddy node tests 84/84 (78 at base plus 6 new), search-basics 185/185. Browser, on the final build (`ebec1f1`, or `c79f422`, whose site output is the same): site-main-thread pass, site-buddy 38/38, site-buddy-placement pass, site-motion-pricing pass, wave412-screenshots pass, site-buddy-3d pass (7 checks). On the first fix commit `0d6ad05` only (it decided the still in the controller instead of the renderer chunk, same behaviour): wave909-experience pass (64 pages, 57 interactions), wave921-ecosystem pass, site-authorities pass. Lint and `tsc` findings on touched files identical to `7e50715`; new files lint clean. Body text of all 33 built pages identical to `7e50715`.

## NOT RUN
Every CI container job (Playwright 1.65 image): NOT RUN here. `site-scroll-smoke.py` NOT RUN (no Firefox or WebKit on this box). Google PageSpeed after release: for the briefing session.

## What a person would see differently
On a phone or laptop with a graphics card: nothing. Screenshots after settling, `/`, `/about/`, `/partner-with-landlord/` at 1280 and 390, compared pixel by pixel with `7e50715`: with reduced motion identical; on the graphics card path (the opt-in, the code a card takes) at most 114 changed pixels, all inside Buddy's box (his idle animation's phase); the homepage identical. On a machine with no graphics card (Google's lab, some virtual machines, a browser that has blocked its card): Buddy is frozen at the first frame of his current action, as with reduced motion, instead of idling, and his chat and showcase gestures do not animate, as with reduced motion; up to 9953 changed pixels, all inside his box.

## Open questions
- Google's lab renderer name is not observable from here. If it is not one the list names, PageSpeed will not improve; the briefing session's PageSpeed run is the proof.
- The homepage JavaScript sits 77 bytes under its 780000 byte allowance (643 at base); the next homepage addition will meet it.

## After the fresh read
Verdict: READY WITH NOTES. This pass (`47817c6` and this report) changed:
- `site-buddy-placement.py` sets `window.__buddySoftwareMotion = true` in both its contexts, so its "motion off while suspended" lines observe a real stop again. Proof by mutation in a throwaway copy (`animated={true}` in `buddy-actor.tsx`, so a hidden or suspended Buddy keeps moving): with the flag the check fails (exit 1, at `buddy_corner_checks.py`'s no clear space wait); with the flag removed it passes (exit 0), which is the lost coverage. On the fix it passes (exit 0).
- `site-main-thread.py` reports a page that cannot be measured as that page's failure and goes on. Proof: `/about/` replaced by a page with no Buddy gives 3 failures (`/about/` at both widths and the control, each "could not be measured") and the other 6 rows still measured.
- The `holdStill` comment in `buddy-3d.js` now gives the measured saving (779923 bytes against 780002 when decided in the controller; the `buddy-3d` chunk loads on the homepage and counts). The workflow comment counts five focused checks.
- Wording: frozen at the first frame of his current action, as with reduced motion.

Not changed, and why:
- The homepage JavaScript has 77 bytes left under its 780000 byte allowance: the chair should know before any homepage work.
- The still path has no journey check in CI beyond the ratchet (motion off on four pages, on in its control); the Buddy journeys deliberately take the motion path.
- The remark that Firefox reports its own name as RENDERER is from memory, not measured here; an unrecognised name only means Buddy keeps idling, so it cannot make anything less safe.

Runs after this pass, this box: build and postbuild exit 0; Buddy node tests 84/84, deploy-scope 5/5, search-basics 185/185; site-main-thread (busy-share version) twice, 0 failures each; site-buddy-placement exit 0; site-buddy 38/38.

## After the first push (21 Dec 2026)
The deploy run was red on one step: the ratchet's control in the CI container read 0.034 busy with Buddy moving on its software renderer, against a floor of 0.30; the eight page rows read 0.0 with motion off. So the CI container does not reproduce the cost this box and Google's lab show (about 100% busy): there a busy-share ratchet is blind, and with the fix removed the pages would have passed. The control did its job by saying so.

The ratchet now asserts the behaviour, which is the same on every machine: on a software renderer, a settled page with no input draws at most 2 Buddy frames in 4 s (0 measured), and the control, with Buddy moving, must draw at least 20 (62 to 64 here; a runner at 3% busy draws faster, so more). The busy share is still printed and still capped at 10% on the page rows, and has no floor in the control. Runs at `82fc682` on this box: fixed green twice, the mutant (`holdStill` forced false) red twice. The CI run after this change: NOT RUN here.

