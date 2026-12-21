import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  isSoftwareRendererName,
  readRendererName,
  rendersInSoftware,
  softwareMotionAllowed,
} from "../src/components/buddy/buddy-software-render.js";

// Wave 1516. Renderer names as browsers report them. The first two are the
// ones measured: this box's Chromium, and the SwiftShader the CI checks ask for.
const SOFTWARE = [
  "ANGLE (Mesa, Vulkan 1.4.335 (llvmpipe (LLVM 20.1.2 256 bits) (0x00000000)), llvmpipe)",
  "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)",
  "Google SwiftShader",
  "llvmpipe, or similar",
  "softpipe",
  "ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)",
  "Chromium Software Rasterizer",
];
const HARDWARE = [
  "ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)",
  "ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)",
  "Apple GPU",
  "Adreno (TM) 640",
  "Mali-G78",
  "ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002503) Direct3D11 vs_5_0 ps_5_0, D3D11)",
  "AMD Radeon Pro 5500M OpenGL Engine",
  "Mesa Intel(R) Xe Graphics (TGL GT2)",
];

test("software renderer names are recognised, graphics cards are not", () => {
  for (const name of SOFTWARE) assert.equal(isSoftwareRendererName(name), true, name);
  for (const name of HARDWARE) assert.equal(isSoftwareRendererName(name), false, name);
  for (const name of ["", "WebKit WebGL", undefined, null, 42]) {
    assert.equal(isSoftwareRendererName(name), false, String(name));
  }
});

function fakeGl({ renderer, unmasked, extension = true, throws = false }) {
  const asked = [];
  return {
    asked,
    RENDERER: 0x1f01,
    getParameter(key) {
      if (throws) throw new Error("context lost");
      return key === 0x1f01 ? renderer : key === 0x9246 ? unmasked : null;
    },
    getExtension(name) {
      asked.push(name);
      return extension ? { UNMASKED_RENDERER_WEBGL: 0x9246 } : null;
    },
  };
}

test("the masked Chromium and Safari name is unmasked through the extension", () => {
  const gl = fakeGl({ renderer: "WebKit WebGL", unmasked: SOFTWARE[1] });
  assert.equal(readRendererName(gl), SOFTWARE[1]);
  assert.equal(rendersInSoftware(gl), true);
  const card = fakeGl({ renderer: "WebKit WebGL", unmasked: "Apple GPU" });
  assert.equal(rendersInSoftware(card), false);
});

test("a plain name is used as it is, without asking for the extension", () => {
  const gl = fakeGl({ renderer: "llvmpipe, or similar", unmasked: "never read" });
  assert.equal(rendersInSoftware(gl), true);
  assert.deepEqual(gl.asked, []);
});

test("an unknown renderer counts as a graphics card, so nothing changes", () => {
  assert.equal(rendersInSoftware(fakeGl({ renderer: "WebKit WebGL", extension: false })), false);
  assert.equal(rendersInSoftware(fakeGl({ throws: true })), false);
});

test("only an explicit true lets the browser checks keep Buddy's motion", () => {
  assert.equal(softwareMotionAllowed({ __buddySoftwareMotion: true }), true);
  for (const scope of [
    undefined,
    null,
    {},
    { __buddySoftwareMotion: "true" },
    { __buddySoftwareMotion: 1 },
  ]) {
    assert.equal(softwareMotionAllowed(scope), false, JSON.stringify(scope));
  }
});

test("the renderer reports it and the controller holds Buddy still on it", () => {
  const renderer = readFileSync(
    new URL("../src/components/buddy/buddy-3d.js", import.meta.url),
    "utf8",
  );
  assert.match(renderer, /const software = rendersInSoftware\(gl\);/);
  assert.match(renderer, /holdStill: software && !softwareMotionAllowed\(globalThis\),/);
  const controller = readFileSync(
    new URL("../src/components/buddy/buddy-3d-controller.tsx", import.meta.url),
    "utf8",
  );
  assert.match(
    controller,
    /function holdsStill\(next: Options\) \{\n\s+return reduced\.matches \|\| !next\.animated \|\| Boolean\(renderer\?\.holdStill\);/,
  );
  assert.match(
    controller,
    /function canMove\(\) \{\n\s+return !holdsStill\(options\) && inActiveViewport\(\);/,
  );
  // Every path that starts motion goes through holdsStill, and the page's own
  // bundle does not carry the renderer name test (the byte allowance).
  assert.doesNotMatch(controller, /buddy-software-render/);
  assert.equal(
    (controller.match(/reduced\.matches \|\| !(next|options)\.animated/g) || []).length,
    1,
  );
});
