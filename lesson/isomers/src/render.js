// Orthographic depth-buffered ball-and-stick / space-filling renderer.
// Intersect spheres and cylinders in model space. No GPU driver, remote
// textures, WebGL or permanent animation loop is required.
import { rotate } from './space.js'

export const face =
  '-apple-system,BlinkMacSystemFont,"PingFang HK","Noto Sans TC","Microsoft JhengHei",sans-serif'
const palette = {
  C: [44, 84, 114],
  H: [239, 238, 235],
  O: [242, 53, 45],
  Cl: [61, 192, 119],
  rod: [167, 187, 207],
  carbon: [72, 133, 155],
  gold: [255, 154, 31],
  aqua: [0, 195, 171],
  pink: [245, 105, 141],
  violet: [151, 113, 244],
  shadow: [33, 44, 77],
  paper: [157, 170, 184],
}
const size = { C: 0.49, H: 0.315, O: 0.47, Cl: 0.59 },
  radius = { C: 1.7, H: 1.2, O: 1.52, Cl: 1.75 }
const tex = new Map()
function material(name) {
  if (tex.has(name)) return tex.get(name)
  // Three bands of reflected light and a diffused key give each element a
  // consistent surface as the camera moves. Texture indexes are normal components.
  const [r, g, b] = palette[name]
  const t = new Uint8ClampedArray(256 * 256 * 4)
  for (let j = 0, k = 0; j < 256; j++)
    for (let i = 0; i < 256; i++, k += 4) {
      const x = (i - 127.5) / 128,
        y = (j - 127.5) / 128,
        z = Math.sqrt(Math.max(0, 1 - x * x - y * y))
      // A curved reflection of the studio windows. The lookup remains a normal
      // map so rotating, dragging, printing and hit testing share the same geometry.
      const key = Math.max(0, -0.42 * x - 0.716 * y + 0.542 * z)
      const bounce = Math.max(0, 0.78 * x + 0.27 * y + 0.08 * z)
      const core = 0.302 + 0.66 * key + 0.108 * bounce + 0.1 * z - 0.026 * y
      const a = 2 * x * z,
        refY = 2 * y * z
      const fresnel = (1 - z) ** 3
      const strip = (u, v, l, h) => Math.exp(-(Math.abs(u / l) ** 6 + Math.abs(v / h) ** 5))
      const soft = Math.exp(-(((x + 0.39) * 3.25) ** 2 + ((y + 0.483) * 5.65) ** 2))
      const sweep =
        strip(a + 0.448 + 0.18 * refY, refY + 0.78 - 0.204 * a, 0.427, 0.145) * (z > 0.48 ? 1 : 0.04)
      const panel =
        strip(a + 0.442 + 0.18 * refY, refY + 0.731 - 0.221 * a, 0.32, 0.06) * (z > 0.48 ? 1 : 0.04)
      const edge = Math.max(0, 0.79 * x - 0.45 * y + 0.027 * z) ** 6
      const light = strip(x - 0.762 - 0.105 * y, y + 0.082, 0.043, 0.33) * 0.51
      const blue = Math.max(0, 0.421 * x + 0.85 * y + 0.044 * z) ** 9
      const rebate = Math.max(0, -0.92 * x + 0.247 * y) ** 12
      const metal = name === 'rod' || name === 'carbon'
      const intensity = name === 'H' ? 0.36 : metal ? 0.92 : 1
      const white = intensity * (34 * soft + 51 * sweep + 63 * panel + 37 * light + 25 * blue)
      const rim = fresnel * (0.58 + 0.4 * Math.cos(3 * x - y))
      const f = core * (metal ? 0.78 + 0.18 * Math.sin(x * 4.12 + y * 3.04) : 1)
      t[k] = r * f + white * 0.991 + 68 * rim + 32 * blue + 114 * edge + 5 * rebate
      t[k + 1] = g * f + white + 123 * rim + 84 * blue + 181 * edge + 76 * rebate + 7
      t[k + 2] = b * f + white * 1.015 + 142 * rim + 149 * blue + 231 * edge + 121 * rebate + 13
    }
  tex.set(name, t)
  return t
}
export function can(w, h) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return c
}
export function font(g, style, px) {
  g.font = style + ' ' + px + 'px ' + face
  g.textBaseline = 'middle'
}
export function roundRect(c, x, y, w, h, r, fill, stroke = null, width = 1) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = width
    c.stroke()
  }
}
export function disk(c, x, y, r, fill, stroke = null, width = 1) {
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (stroke) {
    c.lineWidth = width
    c.strokeStyle = stroke
    c.stroke()
  }
}
export function write(g, str, x, y, px, col, weight = 600, align = 'left', limit = Infinity) {
  font(g, weight, px)
  if (g.measureText(str).width > limit) font(g, weight, (px * limit) / g.measureText(str).width)
  g.fillStyle = col
  g.textAlign = align
  g.fillText(str, x, y)
}
let arena
function buffer(w, h) {
  // One temporary surface, also reused by gallery and PDF exports.
  const n = w * h
  if (!arena || arena.n < n) {
    const len = Math.ceil(n / 16384) * 16384
    const canvas = can(w, h)
    arena = {
      n: len,
      c: canvas,
      ctx: canvas.getContext('2d'),
      z: new Float32Array(len),
      colors: new Uint8ClampedArray(len * 4),
    }
  }
  const { c, ctx, z, colors } = arena
  if (c.width !== w || c.height !== h) {
    c.width = w
    c.height = h
  }
  z.fill(-1e10, 0, n)
  const dst = colors.subarray(0, 4 * n)
  dst.fill(0)
  return { c, ctx, z, w, h, dst }
}
function put(buf) {
  buf.ctx.putImageData(new ImageData(buf.dst, buf.w, buf.h), 0, 0)
}
function ball(buf, o, tex, shadows) {
  const { w, h, z, dst } = buf,
    { x, y, d, r } = o
  // Directional approximation to ambient occlusion using nearby atoms.
  const low = Math.max(0, Math.ceil(y - r)),
    max = Math.min(h - 1, Math.floor(y + r))
  const inv = 1 / r,
    ss = r * r
  const shade = shadows.length
  for (let yy = low; yy <= max; yy++) {
    const y0 = yy - y,
      ny = y0 * inv,
      rem = ss - y0 * y0,
      span = Math.sqrt(rem)
    const start = Math.max(0, Math.ceil(x - span)),
      end = Math.min(w - 1, Math.floor(x + span))
    const ty = ((ny * 127 + 127.5) | 0) << 8
    for (let xx = start, index = yy * w + start; xx <= end; xx++, index++) {
      const x0 = xx - x,
        dh = Math.sqrt(Math.max(0, rem - x0 * x0)),
        front = d + dh
      if (front <= z[index]) continue
      z[index] = front
      const nx = x0 * inv,
        nz = dh * inv
      let shadow = 0
      for (let j = 0; j < shade; j += 4) {
        const c = nx * shadows[j] + ny * shadows[j + 1] + nz * shadows[j + 2]
        if (c > 0.26) {
          const k = (c - 0.26) * 1.35
          shadow += k * k * k * shadows[j + 3]
        }
      }
      const f = Math.max(0.383, 1 - shadow * 1.19)
      const ti = (ty + ((nx * 127 + 127.5) | 0)) << 2,
        id = index << 2
      dst[id] = tex[ti] * f
      dst[id + 1] = tex[ti + 1] * f
      dst[id + 2] = tex[ti + 2] * f
      dst[id + 3] = 255
    }
  }
}
function bar(buf, a, b, r, offset, materialName) {
  const { w, h, z, dst } = buf
  const dx = b.x - a.x,
    dy = b.y - a.y,
    dz = b.d - a.d
  const len = Math.hypot(dx, dy)
  if (len < 0.04) return
  const ux = dx / len,
    uy = dy / len,
    L = Math.hypot(len, dz)
  const sx = a.x - uy * offset,
    sy = a.y + ux * offset
  const x0 = Math.max(0, Math.floor(Math.min(sx, sx + dx) - r)),
    x1 = Math.min(w - 1, Math.ceil(Math.max(sx, sx + dx) + r))
  const y0 = Math.max(0, Math.floor(Math.min(sy, sy + dy) - r)),
    y1 = Math.min(h - 1, Math.ceil(Math.max(sy, sy + dy) + r))
  const k = dz / len,
    L2 = L / len,
    zrot = dz / L,
    ax = r * r,
    mat = material(materialName)
  for (let y = y0; y <= y1; y++)
    for (let x = x0, i = y * w + x0; x <= x1; x++, i++) {
      const c = (x - sx) * ux + (y - sy) * uy,
        s = -(x - sx) * uy + (y - sy) * ux
      if (Math.abs(s) > r) continue
      const near = Math.sqrt(ax - s * s)
      const at = c + near * zrot
      if (at < 0 || at > len) continue
      const front = a.d + c * k + near * L2
      if (front <= z[i]) continue
      z[i] = front
      const fx = (-ux * near * zrot - uy * s) / r,
        fy = (-uy * near * zrot + ux * s) / r
      const t = ((((fy * 127 + 127.5) | 0) << 8) + ((fx * 127 + 127.5) | 0)) << 2
      const u = at / len,
        f = 0.496 + 0.582 * Math.sin(Math.PI * u)
      const ix = i << 2
      dst[ix] = mat[t] * f
      dst[ix + 1] = mat[t + 1] * f
      dst[ix + 2] = mat[t + 2] * f
      dst[ix + 3] = 255
    }
}
export const radii = (kind, mode) => (mode === 'full' ? radius[kind] : size[kind])
export function layout3(r, points, q, options = {}) {
  const mode = options.mode || 'ball',
    n = options.h === false ? r.a.length : r.full.length
  const p = points.slice(0, n).map((xyz, i) => {
    const [x, y, d] = rotate(q, xyz)
    return { x, y: -y, d, r: radii(r.full[i], mode), el: r.full[i], i }
  })
  const l = Math.min(...p.map((v) => v.x - v.r)),
    u = Math.min(...p.map((v) => v.y - v.r))
  const right = Math.max(...p.map((v) => v.x + v.r)),
    lower = Math.max(...p.map((v) => v.y + v.r))
  return { p, w: right - l, h: lower - u, x: (l + right) / 2, y: (u + lower) / 2 }
}
export function place(box, model, options = {}) {
  const { x, y, w, h } = box
  const size = options.fit || model
  const scale = (options.scale ?? Math.min(w / size.w, h / size.h)) * (options.zoom ?? 1)
  const cx = x + w / 2 - size.x * scale,
    cy = y + h / 2 - size.y * scale
  return {
    scale,
    p: model.p.map((v) => ({
      ...v,
      x: cx + v.x * scale,
      y: cy + v.y * scale,
      d: v.d * scale,
      r: v.r * scale,
    })),
  }
}
export function sharedFit(a, b) {
  const l = Math.min(a.x - a.w / 2, b.x - b.w / 2),
    t = Math.min(a.y - a.h / 2, b.y - b.h / 2),
    r = Math.max(a.x + a.w / 2, b.x + b.w / 2),
    d = Math.max(a.y + a.h / 2, b.y + b.h / 2)
  return { x: (l + r) / 2, y: (t + d) / 2, w: r - l, h: d - t }
}
export function draw3(g, box, r, posed, options = {}) {
  const { p, scale } = place(box, posed, options)
  const quality = options.quality || 1.6
  const v = options.clip || box
  const wide = Math.max(2, Math.round(v.w * quality)),
    high = Math.max(2, Math.round(v.h * quality))
  const buf = buffer(wide, high)
  const ballData = p.map((a) => ({
    ...a,
    x: (a.x - v.x) * quality - 0.5,
    y: (a.y - v.y) * quality - 0.5,
    d: a.d * quality,
    r: a.r * quality,
  }))
  const shift = scale * quality
  const tones = options.tones || {}
  if (options.mode !== 'full') {
    for (const [i, j, n] of r.edges) {
      const a = ballData[i],
        b = ballData[j]
      if (!a || !b) continue
      let mat = options.tint || 'rod'
      if (options.bondTone && options.bondTone(i, j)) mat = options.bondTone(i, j)
      if (n === 2) {
        for (const offset of [-0.15, 0.15]) bar(buf, a, b, 0.088 * shift, offset * shift, mat)
      } else bar(buf, a, b, (b.el === 'H' || a.el === 'H' ? 0.091 : 0.131) * shift, 0, mat)
    }
  }
  // Keep highlights stable when a bond moves through the viewing axis.
  const order = ballData.slice().sort((a, b) => b.d - a.d)
  for (const a of order) {
    const materialId = tones[a.i] || options.tint || a.el,
      sh = []
    for (const b of ballData) {
      if (b === a) continue
      const x = b.x - a.x,
        y = b.y - a.y,
        d = b.d - a.d,
        m = Math.hypot(x, y, d)
      const h = b.r / (m - 0.44 * a.r)
      if (h < 0.178) continue
      sh.push(x / m, y / m, d / m, Math.min(0.53, 0.97 * h * h))
    }
    ball(buf, a, material(materialId), sh)
  }
  put(buf)
  g.save()
  g.globalAlpha *= options.alpha ?? 1
  g.drawImage(buf.c, v.x, v.y, v.w, v.h)
  g.restore()
  return { p, scale }
}
export function studio(g, w, h, options = {}) {
  const cx = w * (options.centred ? 0.5 : 0.43),
    cy = h * 0.46
  const fill = g.createRadialGradient(cx, cy, 0, cx, cy, 0.8 * Math.max(w, h))
  fill.addColorStop(0, '#173e56')
  fill.addColorStop(0.51, '#0c243c')
  fill.addColorStop(1, '#050e20')
  g.fillStyle = fill
  g.fillRect(0, 0, w, h)
  g.save()
  if (!options.flat) {
    const wash = g.createLinearGradient(0, 0, w * 0.7, h)
    wash.addColorStop(0, '#1130596b')
    wash.addColorStop(0.47, '#07253900')
    wash.addColorStop(1, '#008f9561')
    g.fillStyle = wash
    g.fillRect(0, 0, w, h)
    const gap = Math.max(21, w / 31)
    const sx = (w / 2) % gap,
      sy = (h / 2) % gap
    g.fillStyle = '#cce9ff08'
    for (let x = sx; x < w; x += gap) g.fillRect(x, 0, 0.65, h)
    for (let y = sy; y < h; y += gap) g.fillRect(0, y, w, 0.65)
    g.fillStyle = 'rgba(188,235,229,.16)'
    for (let x = (w / 2) % gap; x < w; x += gap)
      for (let y = (h / 2) % gap; y < h; y += gap) g.fillRect(x, y, 1.1, 1.1)
  }
  g.restore()
}
export function pick(points, x, y, slop = 6) {
  let best = -1,
    depth = -Infinity
  for (const p of points) {
    const rr = Math.max(15, p.r + slop),
      ds = (p.x - x) ** 2 + (p.y - y) ** 2
    if (ds <= rr * rr && p.d + Math.sqrt(rr * rr - ds) > depth) {
      best = p.i
      depth = p.d + Math.sqrt(rr * rr - ds)
    }
  }
  return best
}
