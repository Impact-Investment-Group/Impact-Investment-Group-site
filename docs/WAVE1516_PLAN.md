# Wave 1516 plan (briefed as C-1218-2, build B): inner pages stop keeping the main thread busy

1. Measured first at `7e50715` (Chromium on this box, no graphics card, CDP trace of the renderer main thread): `/about/`, `/partner-with-landlord/` and `/register/investor/` (desktop) are 99% busy for as long as they stay open; the homepage is not.
2. The trace puts the long tasks in `GLES2::ReadPixels` inside the compositor commit: Buddy's WebGL canvas, drawn every frame by his idle loop, is drawn by the processor and copied back on the main thread each frame.
3. Switch-off proof: no WebGL, or reduced motion, and the busy time goes. The homepage is quiet only because its corner has no clear space, so Buddy is hidden there and does not draw.
4. Fix at the cause: when the WebGL renderer is a software one (SwiftShader, llvmpipe and the like), Buddy holds still between changes, as he already does for reduced motion. A graphics card changes nothing.
5. The renderer name test lives in `src/components/buddy/buddy-software-render.js` with node tests; `createBuddyRenderer` reports it; the controller reads it.
6. Buddy browser checks that pin his motion opt back in to motion on their software renderer, so they still guard what a visitor with a graphics card sees.
7. Ratchet `scripts/site-main-thread.py`: busy share of a quiet window after settle on four pages at 390 and 1280, ceiling far below the broken state, plus a control that must see the fault; wired into the `focused` job, which never skips.
8. Mutation: ratchet red with the fix reverted, green with it, three runs each.
9. Verify: both builds, node tests, Buddy checks this box can run, lint and `tsc` on touched files, body text and screenshot comparison with `7e50715`, dash scan, clean tree.
