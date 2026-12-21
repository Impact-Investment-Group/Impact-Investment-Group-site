/**
 * Wave 1516. Does this browser draw WebGL with the processor instead of a
 * graphics card?
 *
 * With no graphics card (Google's PageSpeed lab, a headless test browser, a
 * machine whose card the browser has blocked) every WebGL frame is drawn in
 * software and copied back on the page's main thread, about 60 ms a frame on
 * the measuring box. Buddy's idle loop asks for a frame every animation frame,
 * so an inner page where he stands in the corner kept the main thread busy
 * for as long as it was open. On such a renderer Buddy holds still between
 * changes, exactly as he does for reduced motion. A graphics card changes
 * nothing.
 */

/** Renderer names that mean software drawing. Matched case-insensitively. */
export const SOFTWARE_RENDERER =
  /swiftshader|llvmpipe|softpipe|lavapipe|software rasterizer|microsoft basic render/i;

/** True when a WebGL renderer name is a software one. */
export function isSoftwareRendererName(name) {
  return typeof name === "string" && SOFTWARE_RENDERER.test(name);
}

/**
 * The renderer's name. Chromium and Safari report a masked "WebKit WebGL" as
 * RENDERER and give the real name through WEBGL_debug_renderer_info; Firefox
 * gives its own name as RENDERER and is not asked for the extension.
 */
export function readRendererName(gl) {
  try {
    const plain = String(gl.getParameter(gl.RENDERER) || "");
    if (plain !== "WebKit WebGL") return plain;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    return info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL) || plain) : plain;
  } catch {
    return "";
  }
}

/** True when this context draws in software. Unknown counts as a graphics card. */
export function rendersInSoftware(gl) {
  return isSoftwareRendererName(readRendererName(gl));
}

/**
 * The browser checks run on machines with no graphics card but guard what a
 * visitor with one sees, so they set this flag before the page loads to keep
 * Buddy's motion. Nothing on the site sets it.
 */
export function softwareMotionAllowed(scope) {
  return Boolean(scope && scope.__buddySoftwareMotion === true);
}
