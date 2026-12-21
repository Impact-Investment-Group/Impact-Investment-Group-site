"""CI-only single-actor travel, route continuity and accessibility evidence."""
import functools
import http.server
import json
from pathlib import Path
import threading
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright
from buddy_corner_checks import assert_corner_placement

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs/screenshots/wave909/buddy-placement"
OUT.mkdir(parents=True, exist_ok=True)


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=str(ROOT / "dist/client")))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{server.server_address[1]}"
REPORT = []
# Wave 1516: on this runner's software renderer Buddy now holds still; keep his motion so "off" under suspension is observed.
SOFTWARE_MOTION = "window.__buddySoftwareMotion = true;"
ERRORS = []


def observe(page):
    page.on('pageerror', lambda error: ERRORS.append(str(error)))
    page.on('console', lambda message: ERRORS.append(message.text) if message.type == 'error' else None)
    page.on('requestfailed', lambda request: ERRORS.append(f'{request.url}: {request.failure}'))
    return page


def requests(route):
    request = route.request
    if urlparse(request.url).path == "/public/buddy/status":
        route.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body='{"configured":true}')
    elif request.url.startswith(BASE) and request.method == "GET":
        route.continue_()
    else:
        route.abort()


def click_visible_control(page, control, point=None):
    """Use viewport input without scrolling an already-visible sticky control."""
    expect(control).to_be_visible()
    box = control.bounding_box()
    assert box is not None, "Visible control has no bounding box"
    if point is None:
        point = {"x": box["x"] + box["width"] / 2, "y": box["y"] + box["height"] / 2}
    viewport = page.viewport_size
    assert 0 <= point["x"] < viewport["width"] and 0 <= point["y"] < viewport["height"], "Control click point is outside the viewport"
    assert box["x"] <= point["x"] < box["x"] + box["width"] and box["y"] <= point["y"] < box["y"] + box["height"], "Click point is outside the control"
    assert control.evaluate("""(element, point) => {
      const hit = document.elementFromPoint(point.x, point.y);
      return hit !== null && (hit === element || element.contains(hit));
    }""", point), "Another element covers the control click point"
    page.mouse.click(point["x"], point["y"])


def one_actor(page, placement):
    expect(page.locator("[data-buddy-actor]")).to_have_count(1)
    expect(page.locator("[data-buddy-form]")).to_have_count(1)
    expect(page.locator("[data-buddy-form] canvas")).to_have_count(1)
    expect(page.locator("[data-buddy-actor]")).to_have_attribute("data-buddy-placement", placement)
    assert page.evaluate("window.__buddyActorCanvas === document.querySelector('[data-buddy-actor] canvas')"), "Travel or chat replaced the persistent actor"
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), "Actor introduced page overflow"


def observe_trip(page, destination):
    """Latch movement so slow browser work cannot miss a completed flight."""
    page.evaluate("""destination => {
      window.__buddyTripObserver?.disconnect();
      const actor = document.querySelector('[data-buddy-actor]');
      window.__buddyTrip = {first: null, travelled: false};
      window.__buddyTripObserver = new MutationObserver(() => {
        if (actor.dataset.buddyPlacement !== destination || getComputedStyle(actor).visibility !== 'visible') return;
        const trip = window.__buddyTrip, rect = actor.getBoundingClientRect();
        trip.travelled ||= actor.dataset.buddyTravelling === 'true';
        trip.first ??= {travelling: actor.dataset.buddyTravelling,
          x: rect.x, y: rect.y, size: rect.width,
          targetX: Number(actor.dataset.buddyTargetX), targetY: Number(actor.dataset.buddyTargetY),
          targetSize: Number(actor.dataset.buddyTargetSize)};
      });
      window.__buddyTripObserver.observe(actor, {attributes:true,
        attributeFilter:['style', 'data-buddy-placement', 'data-buddy-travelling']});
    }""", destination)


def assert_trip(page, animated):
    try:
        page.wait_for_function('window.__buddyTrip?.first !== null')
        if animated:
            page.wait_for_function('window.__buddyTrip.travelled === true')
        else:
            first = page.evaluate('window.__buddyTrip.first')
            assert first['travelling'] == 'false', f'Hidden or reduced-motion actor flew across the page: {first}'
            assert all(abs(first[key] - first[target]) < 1 for key, target in
                       (('x', 'targetX'), ('y', 'targetY'), ('size', 'targetSize'))), f'Actor reappeared outside its safe destination: {first}'
    finally:
        page.evaluate('window.__buddyTripObserver?.disconnect()')


def canvas_layout(page):
    """CSS owns layout while OGL owns backing pixels, including ambient scenery."""
    layout = page.locator("[data-buddy-actor] [data-buddy-form]").evaluate("""container => {
      const canvas = container.querySelector('canvas');
      const expanded = canvas.classList.contains('right-0');
      const inspecting = container.closest('[data-buddy-actor]').dataset.buddyPlacement === 'inspect';
      const c = canvas.getBoundingClientRect(), a = container.getBoundingClientRect();
      const drawX = expanded ? canvas.clientWidth - container.clientWidth * 5 / 8 : canvas.clientWidth / 2;
      return {expanded, inspecting, inlineWidth:canvas.style.width, inlineHeight:canvas.style.height,
        containerWidth:container.clientWidth, containerHeight:container.clientHeight,
        canvasWidth:canvas.clientWidth, canvasHeight:canvas.clientHeight,
        centreX:a.x + a.width / 2, centreY:a.y + a.height / 2,
        drawX:c.x + drawX * c.width / canvas.clientWidth, drawY:c.y + c.height / 2,
        rightError:c.right - a.right - (inspecting ? 0 : a.width / 8),
        canvasLeft:c.left,canvasRight:c.right,viewportWidth:innerWidth};
    }""")
    assert not layout["inlineWidth"] and not layout["inlineHeight"], f"OGL overrode canvas CSS layout: {layout}"
    expected_width = layout["containerWidth"] * (1 if layout["inspecting"] else 1.75 if layout["expanded"] else 1.25)
    expected_height = layout["containerHeight"] * (1.125 if layout["expanded"] else 1)
    assert abs(layout["canvasWidth"] - expected_width) < 1, f"Canvas width does not follow its active layout: {layout}"
    assert abs(layout["canvasHeight"] - expected_height) < 1, f"Canvas height does not follow its active layout: {layout}"
    assert abs(layout["rightError"]) < 1, f"Canvas lost its fixed arm-padding anchor: {layout}"
    assert abs(layout["drawX"] - layout["centreX"]) < 1 and abs(layout["drawY"] - layout["centreY"]) < 1, f"Rendered origin shifted away from the actor centre: {layout}"
    # A slot or ambient change can precede the ResizeObserver by one frame.
    page.wait_for_function("""() => {
      const canvas = document.querySelector('[data-buddy-actor] canvas');
      const ratio = Math.min(2, devicePixelRatio || 1);
      return canvas && canvas.width === Math.round(canvas.clientWidth * ratio) &&
        canvas.height === Math.round(canvas.clientHeight * ratio);
    }""", timeout=5000)
    return layout


def settled_in_slot(page, kind):
    try:
        if kind == "corner":
            if assert_corner_placement(page):
                canvas_layout(page)
            return
        page.wait_for_function("""kind => {
          const actor = document.querySelector('[data-buddy-actor]');
          const slot = document.querySelector(`[data-buddy-slot='${kind}'][data-buddy-occupied]`);
          if (!actor || !slot || actor.dataset.buddyTravelling !== 'false') return false;
          const a = actor.getBoundingClientRect(), s = slot.getBoundingClientRect();
          return Math.abs(a.x + a.width / 2 - s.x - s.width / 2) < 1 &&
            Math.abs(a.y + a.height / 2 - s.y - s.height / 2) < 1;
        }""", arg=kind)
        canvas_layout(page)
    except Exception:
        evidence = page.evaluate("""() => ({scrollY, width:innerWidth, height:innerHeight,
          elements:[...document.querySelectorAll('[data-buddy-actor], [data-buddy-slot]')].map(el => ({
            data:{...el.dataset}, rect:el.getBoundingClientRect().toJSON(),
            visibility:getComputedStyle(el).visibility, display:getComputedStyle(el).display
          }))})""")
        name = f"failure-{page.viewport_size['width']}-{kind}"
        (OUT / f"{name}.json").write_text(json.dumps(evidence, indent=2), encoding="utf-8")
        page.screenshot(path=str(OUT / f"{name}.png"))
        raise


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    try:
        for width in (390, 768, 1280):
            for reduced in (False, True):
                context = browser.new_context(viewport={"width": width, "height": 844}, reduced_motion="reduce" if reduced else "no-preference")
                context.add_init_script(SOFTWARE_MOTION)
                context.route("**/*", requests)
                page = observe(context.new_page())
                page.goto(BASE + "/platform", wait_until="networkidle")
                page.wait_for_selector('[data-buddy-actor] [data-buddy-status="ready"]', state='attached')
                page.evaluate("window.__buddyActorCanvas = document.querySelector('[data-buddy-actor] canvas')")
                one_actor(page, "corner")
                settled_in_slot(page, "corner")
                corner_visible = page.locator('[data-buddy-actor]').is_visible()
                observe_trip(page, "page")
                showcase = page.locator('[data-buddy-showcase] [data-buddy-slot="page"]')
                showcase.evaluate("el => el.scrollIntoView({block:'center', behavior:'instant'})")
                assert_trip(page, animated=corner_visible and not reduced)
                settled_in_slot(page, "page")
                one_actor(page, "page")
                page.locator("[data-buddy-showcase]").get_by_role("button", name="Care & support", exact=True).click()
                expect(page.locator("[data-buddy-actor] [data-buddy-form]")).to_have_attribute("data-buddy-form", "support")
                page.wait_for_timeout(3400 if not reduced else 100)
                # On a phone the controls sit below the illustration. Clicking
                # them can scroll its slot out of view, correctly returning Buddy
                # to the corner. Put the page destination back in the reading area
                # before asserting the subsequent chat-to-page return.
                showcase.evaluate("el => el.scrollIntoView({block:'center', behavior:'instant'})")
                settled_in_slot(page, "page")
                one_actor(page, "page")
                page.screenshot(path=str(OUT / f"page-{width}-{'reduced' if reduced else 'motion'}.png"))
                expect(page.locator('[data-buddy-actor]')).to_be_visible()
                observe_trip(page, "chat")
                click_visible_control(page, page.locator("[data-buddy-launcher]"))
                expect(page.locator("[data-buddy-chat]")).to_be_visible()
                assert_trip(page, animated=not reduced)
                settled_in_slot(page, "chat")
                one_actor(page, "chat")
                expected_size = 176 if width < 640 else 192
                assert abs(page.locator("[data-buddy-actor]").bounding_box()["width"] - expected_size) < 1, "Buddy did not retain the full character stage below his speech bubble"
                expect(page.locator('[data-buddy-chat]')).to_have_attribute('data-buddy-interface', 'speech')
                bubble = page.locator('[data-buddy-speech-bubble]').bounding_box()
                slot = page.locator('[data-buddy-slot="chat"]').bounding_box()
                composer = page.locator('[data-buddy-chat] form').bounding_box()
                assert bubble['y'] + bubble['height'] <= slot['y'] + 1, 'Reply bubble overlaps Buddy'
                assert slot['y'] + slot['height'] <= composer['y'] + 1, 'Composer overlaps Buddy'
                page.get_by_label("Your question for Buddy", exact=True).fill("Retain this draft while Buddy travels.")
                page.locator("[data-buddy-chat]").get_by_role("button", name="Close Buddy", exact=True).click()
                settled_in_slot(page, "page")
                one_actor(page, "page")
                page.locator("[data-buddy-launcher]").click()
                expect(page.get_by_label("Your question for Buddy", exact=True)).to_have_value("Retain this draft while Buddy travels.")
                page.locator("[data-buddy-chat]").get_by_role("button", name="Close Buddy", exact=True).click()
                page.evaluate("scrollTo({top:0,behavior:'instant'})")
                settled_in_slot(page, "corner")
                one_actor(page, "corner")
                page.get_by_role("button", name="Minimize Buddy", exact=True).click()
                expect(page.locator("[data-buddy-actor]")).to_be_hidden()
                showcase.evaluate("el => el.scrollIntoView({block:'center', behavior:'instant'})")
                expect(page.locator("[data-buddy-actor]")).to_be_hidden()
                page.get_by_role("button", name="Show Buddy", exact=True).click()
                settled_in_slot(page, "page")
                one_actor(page, "page")
                page.locator('a[href="/contact"]').first.evaluate("el => el.click()")
                page.wait_for_url("**/contact")
                expect(page.locator('h1')).to_be_visible()
                assert page.evaluate("window.__buddyActorCanvas === document.querySelector('[data-buddy-actor] canvas')"), "Client navigation replaced Buddy"
                expect(page.locator("[data-buddy-form]")).to_have_count(1)
                page.goto(BASE + "/solutions", wait_until="networkidle")
                page.wait_for_selector('[data-buddy-actor] [data-buddy-status="ready"]', state='attached')
                page.evaluate("window.__buddyActorCanvas = document.querySelector('[data-buddy-actor] canvas')")
                expect(page.locator('img[src*="solution/trio"]')).to_have_count(0)
                solution_slots = page.locator('[data-buddy-slot="page"]')
                expect(solution_slots).to_have_count(2)
                for index, form in enumerate(("property", "investment")):
                    solution_slots.nth(index).evaluate("el => el.scrollIntoView({block:'center', behavior:'instant'})")
                    settled_in_slot(page, "page")
                    expect(solution_slots.nth(index)).to_have_attribute("data-buddy-occupied", "true")
                    expect(page.locator("[data-buddy-actor] [data-buddy-form]")).to_have_attribute("data-buddy-form", form)
                    one_actor(page, "page")
                page.screenshot(path=str(OUT / f"solutions-{width}-{'reduced' if reduced else 'motion'}.png"))
                if width < 1280:
                    # This custom modal leaves the page mounted without the
                    # aria-hidden/inert attributes supplied by Radix dialogs.
                    menu_trigger = page.get_by_role("button", name="Open menu", exact=True)
                    menu_scroll = page.evaluate("scrollY")
                    assert menu_scroll > 0, "The menu journey must start at the lower page illustration"
                    for close_method in ("escape", "button", "scrim"):
                        # Locator click scrolls this sticky trigger toward the
                        # root's padded scroll area before sending pointer input.
                        click_visible_control(page, menu_trigger)
                        menu = page.get_by_role("dialog", name="Site menu", exact=True)
                        expect(menu).to_be_visible()
                        page.wait_for_function("""() => {
                          const drawer = document.getElementById('site-drawer');
                          if (!drawer) return false;
                          const rect = drawer.getBoundingClientRect();
                          return rect.left >= 0 && Math.abs(rect.right - innerWidth) < 1;
                        }""")
                        assert abs(page.evaluate("scrollY") - menu_scroll) < 1, "Opening the Site menu moved the reading position"
                        expect(page.locator("[data-buddy-actor]")).to_be_hidden()
                        expect(page.locator("[data-buddy-actor]")).to_have_attribute("data-buddy-suspended", "modal")
                        expect(page.locator("[data-buddy-actor] [data-buddy-form]")).to_have_attribute("data-buddy-motion", "off")
                        assert page.evaluate("window.__buddyActorCanvas === document.querySelector('[data-buddy-actor] canvas')"), "The Site menu replaced Buddy"
                        if close_method == "escape":
                            page.keyboard.press("Escape")
                        elif close_method == "button":
                            click_visible_control(page, menu.get_by_role("button", name="Close menu", exact=True))
                        else:
                            click_visible_control(page, page.locator(".drawer-scrim"), {"x": 12, "y": 422})
                        expect(menu).to_have_count(0)
                        expect(menu_trigger).to_be_focused()
                        assert abs(page.evaluate("scrollY") - menu_scroll) < 1, f"Closing the Site menu by {close_method} moved the reading position"
                        settled_in_slot(page, "page")
                        expect(solution_slots.nth(1)).to_have_attribute("data-buddy-occupied", "true")
                        expect(page.locator("[data-buddy-actor]")).to_be_visible()
                        expect(page.locator("[data-buddy-actor]")).to_have_attribute("data-buddy-suspended", "none")
                        one_actor(page, "page")
                page.goto(BASE + "/partners", wait_until="networkidle")
                page.wait_for_selector('[data-buddy-actor] [data-buddy-status="ready"]', state='attached')
                page.evaluate("window.__buddyActorCanvas = document.querySelector('[data-buddy-actor] canvas')")
                trigger = page.locator('[data-role="investor"]')
                trigger.focus()
                page.keyboard.press("Enter")
                partner_dialog = page.get_by_role("dialog", name="Property Investor", exact=True)
                expect(partner_dialog).to_be_visible()
                expect(partner_dialog).to_have_attribute("data-state", "open")
                # Visible portal markup can precede Radix's focus/layer effects.
                # Exercise Escape after actual keyboard readiness and the opening
                # animation, without adding a fixed delay or retrying the key.
                modal_close = partner_dialog.get_by_role("button", name="Close", exact=True)
                expect(modal_close).to_be_focused()
                partner_dialog.evaluate("node => Promise.all(node.getAnimations().map(animation => animation.finished.catch(() => {})))")
                expect(partner_dialog).to_have_attribute("data-state", "open")
                expect(modal_close).to_be_focused()
                expect(page.locator("[data-buddy-actor]")).to_be_hidden()
                expect(page.locator("[data-buddy-actor]")).to_have_attribute("data-buddy-suspended", "modal")
                expect(page.locator("[data-buddy-actor] [data-buddy-form]")).to_have_attribute("data-buddy-motion", "off")
                assert page.evaluate("window.__buddyActorCanvas === document.querySelector('[data-buddy-actor] canvas')"), "An unrelated modal replaced the actor"
                page.keyboard.press("Escape")
                expect(page.get_by_role("dialog")).to_have_count(0)
                settled_in_slot(page, "corner")
                expect(page.locator("[data-buddy-actor]")).to_have_attribute("data-buddy-suspended", "none")
                assert page.evaluate("window.__buddyActorCanvas === document.querySelector('[data-buddy-actor] canvas')"), "Closing an unrelated modal remounted the actor"
                expect(trigger).to_be_focused()
                REPORT.append({"width": width, "reduced_motion": reduced, "single_actor": True, "chat_and_route_continuity": True, "unrelated_modal_suspension": True, "site_menu_suspension": width < 1280})
                context.close()
        # These actual page controls were obscured by the enlarged corner actor.
        # Keep the full actor footprint clear, not merely its pointer target.
        context = browser.new_context(viewport={"width": 1280, "height": 900})
        context.add_init_script(SOFTWARE_MOTION)
        context.route("**/*", requests)
        page = observe(context.new_page())
        for route, selector in (("/", "#hero-role-resident-label"), ("/legal", "button[aria-label='Copy registered office']")):
            page.goto(BASE + route, wait_until="networkidle")
            page.wait_for_selector('[data-buddy-actor] [data-buddy-status="ready"]', state='attached')
            settled_in_slot(page, "corner")
            if page.locator("[data-buddy-actor]").is_visible():
                assert page.locator(selector).evaluate("""el => {
                  const a = document.querySelector('[data-buddy-actor] canvas').getBoundingClientRect();
                  const b = el.getBoundingClientRect();
                  return a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom;
                }"""), f"Corner Buddy obscures {selector}"
            page.screenshot(path=str(OUT / f"clear-corner-{'home' if route == '/' else 'legal'}-1280.png"))
            REPORT.append({"route": route, "corner_content_clear": True})
        # Exercise the actual expanded scenery layout and its return to the
        # ordinary chat canvas. Find real page whitespace without DOM fixtures.
        page.goto(BASE + "/", wait_until="networkidle")
        page.wait_for_selector('[data-buddy-actor] [data-buddy-status="ready"]', state='attached')
        page.evaluate("window.__buddyActorCanvas = document.querySelector('[data-buddy-actor] canvas')")
        expanded_corner = False
        for step in range(80):
            at_end = page.evaluate("""step => {
              const end = Math.max(0, document.documentElement.scrollHeight - innerHeight);
              const top = Math.min(end, step * Math.floor(innerHeight / 3));
              scrollTo({top, behavior:'instant'});
              return top === end;
            }""", step)
            page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
            settled_in_slot(page, "corner")
            if page.locator("[data-buddy-actor]").is_visible() and canvas_layout(page)["expanded"]:
                expanded_corner = True
                break
            if at_end:
                break
        assert expanded_corner, "No real homepage corner allowed the expanded ambient canvas"
        one_actor(page, "corner")
        click_visible_control(page, page.locator("[data-buddy-launcher]"))
        expect(page.locator("[data-buddy-chat]")).to_be_visible()
        settled_in_slot(page, "chat")
        assert not canvas_layout(page)["expanded"], "Chat retained the ambient canvas layout"
        one_actor(page, "chat")
        page.locator("[data-buddy-chat]").get_by_role("button", name="Close Buddy", exact=True).click()
        settled_in_slot(page, "corner")
        assert canvas_layout(page)["expanded"], "Closing chat did not restore the expanded corner canvas"
        one_actor(page, "corner")
        REPORT.append({"canvas_css_layout": True, "ambient_chat_layout_roundtrip": True, "persistent_actor": True})
        context.close()
    except Exception as error:
        if "page" in locals() and not page.is_closed():
            evidence = page.evaluate("""() => ({url:location.href, scrollY, width:innerWidth, height:innerHeight,
              rootOverflow:document.documentElement.style.overflow, bodyOverflow:document.body.style.overflow,
              observedTrip:window.__buddyTrip,
              focused:document.activeElement?.outerHTML.slice(0,1000),
              dialogs:[...document.querySelectorAll('[role="dialog"]')].map(el => ({
                id:el.id, state:el.getAttribute('data-state'), modal:el.getAttribute('aria-modal'),
                labelledBy:el.getAttribute('aria-labelledby'), containsFocus:el.contains(document.activeElement),
                visibility:getComputedStyle(el).visibility, display:getComputedStyle(el).display,
                opacity:getComputedStyle(el).opacity,
                animations:el.getAnimations().map(animation => ({state:animation.playState, currentTime:animation.currentTime}))
              })),
              elements:[...document.querySelectorAll('[data-buddy-actor], [data-buddy-slot], [data-buddy-form], #site-drawer')].map(el => ({
                data:{...el.dataset}, rect:el.getBoundingClientRect().toJSON(),
                visibility:getComputedStyle(el).visibility, display:getComputedStyle(el).display
              }))})""")
            evidence["error"] = str(error)
            evidence["browser_errors"] = ERRORS
            (OUT / "failure-state.json").write_text(json.dumps(evidence, indent=2), encoding="utf-8")
            page.screenshot(path=str(OUT / "failure-state.png"))
        raise
    finally:
        browser.close()
        server.shutdown()
        (OUT / "report.json").write_text(json.dumps(REPORT, indent=2), encoding="utf-8")
print(json.dumps(REPORT, indent=2))
