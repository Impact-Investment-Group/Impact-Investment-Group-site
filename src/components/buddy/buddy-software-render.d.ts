export const SOFTWARE_RENDERER: RegExp;
export function isSoftwareRendererName(name: unknown): boolean;
export function readRendererName(gl: WebGLRenderingContext | WebGL2RenderingContext): string;
export function rendersInSoftware(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean;
export function softwareMotionAllowed(scope: unknown): boolean;
