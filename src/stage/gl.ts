/** The few WebGL helpers the stage needs; no library. */
export type GL = WebGL2RenderingContext

export interface Program {
  use(): void
  uniform(name: string): WebGLUniformLocation | null
  handle: WebGLProgram
}

export function program(gl: GL, vertex: string, fragment: string): Program {
  const handle = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, `#version 300 es\nprecision highp float;\nprecision highp int;\n${source}`)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(shader) ?? 'shader failed')
    gl.attachShader(handle, shader)
  }
  gl.linkProgram(handle)
  if (!gl.getProgramParameter(handle, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(handle) ?? 'link failed')
  const locations = new Map<string, WebGLUniformLocation | null>()
  return {
    handle,
    use: () => gl.useProgram(handle),
    uniform: (name) => {
      if (!locations.has(name)) locations.set(name, gl.getUniformLocation(handle, name))
      return locations.get(name)!
    },
  }
}

export interface Target {
  texture: WebGLTexture
  bind(): void
  resize(width: number, height: number): void
}

/** An offscreen picture. Both users are soft shapes, so a quarter of the screen's size is enough. */
export function target(gl: GL): Target {
  const texture = gl.createTexture()
  const buffer = gl.createFramebuffer()
  let size = [0, 0]
  gl.bindTexture(gl.TEXTURE_2D, texture)
  for (const [name, value] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ]) gl.texParameteri(gl.TEXTURE_2D, name, value)
  return {
    texture,
    bind: () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer)
      gl.viewport(0, 0, size[0], size[1])
    },
    resize: (width, height) => {
      size = [Math.max(1, Math.round(width)), Math.max(1, Math.round(height))]
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size[0], size[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
    },
  }
}

export type Color = [number, number, number]

/** Reads a colour token as 0..1 numbers, whatever notation the token uses. */
export function readColor(element: Element, token: string): Color {
  const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  context.fillStyle = getComputedStyle(element).getPropertyValue(token).trim()
  context.fillRect(0, 0, 1, 1)
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data
  return [r / 255, g / 255, b / 255]
}
