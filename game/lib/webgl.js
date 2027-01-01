// The two things every drawing on the graphics chip does alike.

/**
 * Hands a shader over to be built. Nothing here asks whether it worked: that question makes the page wait for the chip,
 * so whoever links the program asks later, when the chip says it is done (KHR_parallel_shader_compile).
 * @param {number} type gl.VERTEX_SHADER or gl.FRAGMENT_SHADER
 */
export function startShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

/** Gives the chip back at once. A page may only have a few of them, and Safari takes its time to clean up by itself. */
export const releaseChip = gl => gl?.getExtension('WEBGL_lose_context')?.loseContext();
