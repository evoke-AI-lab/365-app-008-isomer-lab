import { clamp, roll, qmul, slerp, mix, rawXYZ, startPose, ease } from './space.js'
import { layout3, draw3, sharedFit, roundRect, write, disk } from './render.js'
import { diagram } from './diagram.js'
import { phase, phaseName, showT } from './thermal.js'

export const letters = 'ABCDE'
export const tag = (g, text, x, y, r, color = '#bed4e1', dark = '#0d2e3a') => {
  disk(g, x, y, r, color)
  write(g, text, x, y + 0.2, r * 1.21, dark, 750, 'center')
}
export function anchor(g, a, text, color, badge) {
  const rr = Math.min(a.r * 0.59, Math.max(10, Math.min(20, a.r * 0.5)))
  disk(g, a.x, a.y, a.r + 4, null, color, 2)
  disk(g, a.x, a.y, rr, badge, '#ffffffad', 1)
  write(g, String(text), a.x, a.y + 0.4, rr * 1.22, 'white', 700, 'center')
}
function guide(g, a, b) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    dist = Math.hypot(dx, dy)
  if (dist < a.r + b.r + 38) return
  const ox = dy / dist,
    oy = -dx / dist
  const x = (a.x + b.x) * 0.5 - ox * dist * 0.42,
    y = (a.y + b.y) * 0.5 - oy * dist * 0.42
  const len = Math.hypot(x - a.x, y - a.y),
    nx = (x - b.x) / len,
    ny = (y - b.y) / len
  const xx = b.x + nx * (b.r + 9),
    yy = b.y + ny * (b.r + 9)
  g.save()
  g.strokeStyle = '#fff1c0'
  g.lineWidth = 2
  g.lineCap = 'round'
  g.shadowColor = '#142832'
  g.shadowBlur = 3
  g.setLineDash([4, 5])
  g.beginPath()
  g.moveTo(a.x + ((x - a.x) / len) * (a.r + 7), a.y + ((y - a.y) / len) * (a.r + 7))
  g.quadraticCurveTo(x, y, xx + nx * 7, yy + ny * 7)
  g.stroke()
  g.fillStyle = '#fff1c0'
  g.beginPath()
  g.moveTo(xx, yy)
  g.lineTo(xx + nx * 11 + ny * 5, yy + ny * 11 - nx * 5)
  g.lineTo(xx + nx * 11 - ny * 5, yy + ny * 11 + nx * 5)
  g.closePath()
  g.fill()
  g.restore()
}
export function soloScene(g, box, r, view, opts = {}) {
  const { q, variant = 0 } = view
  const model = layout3(r, rawXYZ(r, variant), q, opts)
  const { select = -1, focus = -1, valid = [], hint = false } = opts
  const tones = {}
  if (select >= 0) tones[select] = 'gold'
  if (focus >= 0) tones[focus] = 'aqua'
  const drawing = draw3(g, box, r, model, { ...opts, tones })
  if (select >= 0 && opts.mark) {
    const p = drawing.p
    if (hint && focus >= 0 && opts.mode !== 'full') guide(g, p[select], p[focus])
    if (opts.mode !== 'full') {
      for (const j of valid) {
        if (j === focus) anchor(g, p[j], j + 1, '#9effe3', '#006c60')
        else if (!hint) tag(g, String(j + 1), p[j].x, p[j].y, clamp(p[j].r * 0.5, 9, 15), '#acffdd')
      }
      anchor(g, p[select], select + 1, '#ffdaa0', '#944100')
    }
  }
  return drawing
}
export function duoScene(g, box, pair, view, opts = {}) {
  const { x, y, w, h } = box
  const mini = w < 580
  const sep = mini ? 10 : 18
  const { a, b, match, flex, kind } = pair
  const progress = clamp(view.align || 0, 0, 1),
    spin = ease(clamp(progress * 1.65, 0, 1)),
    join = ease(clamp((progress - 0.22) / 0.78, 0, 1))
  const qa = view.qa || pair.qa,
    qb = view.qb || pair.qb
  const theQ = slerp(qb, qmul(qa, match.q), spin)
  const angle = flex ? (view.torsion ?? 120) * (1 - ease(clamp((progress - 0.38) / 0.62, 0, 1))) : 0
  const A = layout3(a.r, pair.pointsA, qa, opts),
    B = layout3(b.r, pair.rotB(angle), theQ, opts)
  const drawFormula = opts.flat !== false
  const bh = drawFormula ? h * 0.267 : 0,
    labelH = opts.letters === false ? 0 : clamp(h * 0.085, 22, 42)
  const fw = (w - sep) * 0.5,
    padding = Math.min(20, fw * 0.048)
  const height = h - bh - labelH
  const fit = sharedFit(A, B)
  const initial = Math.min(
    (fw - 2 * padding) / Math.max(A.w, B.w),
    (height - 2 * padding) / Math.max(A.h, B.h),
  )
  const combined = Math.min((w - 2 * padding) / fit.w, (height - 2 * padding) / fit.h, initial * 1.57)
  const scale = mix(initial, combined, join)
  const inks = opts.light ? ['#05696a', '#9d4807'] : ['#77f6da', '#ffc778']
  const joinColour = join > 0.02 && kind !== 'same'
  const badge = clamp(w * 0.021, 10, Math.min(29, labelH * 0.47))
  if (!join && opts.divide !== false) {
    g.save()
    g.lineWidth = 1
    g.strokeStyle = opts.light ? '#b3c8c9' : '#d1efe940'
    g.beginPath()
    g.moveTo(x + w / 2, y + labelH * 0.3)
    g.lineTo(x + w / 2, y + h - 4)
    g.stroke()
    g.restore()
  }
  const screens = []
  for (let k = 0; k < 2; k++) {
    const obj = k ? b : a,
      left = x + k * (fw + sep),
      m = k ? B : A
    const mx = mix(left + fw * 0.5, x + w / 2, join)
    let slot = { x: mx - fw / 2, y: y + labelH, h: height, w: fw }
    const boxClip = join > 0 ? { x, y: y + labelH, w, h: height } : slot
    const common = { ...m, x: mix(m.x, fit.x, join), y: mix(m.y, fit.y, join) }
    const knobs = {
      ...opts,
      scale,
      fit: common,
      clip: boxClip,
      tint: joinColour ? (k ? 'gold' : 'aqua') : null,
      alpha: joinColour ? (k ? 1 - join * 0.44 : 1 - join * 0.12) : 1,
    }
    g.save()
    g.beginPath()
    g.rect(boxClip.x, boxClip.y, boxClip.w, boxClip.h)
    g.clip()
    const img = draw3(g, slot, obj.r, m, knobs)
    g.restore()
    screens.push(img.p)
    if (opts.letters !== false) {
      const yy = y + labelH * 0.46
      const cx = left + fw / 2
      tag(g, 'AB'[k], cx, yy, badge, inks[k], opts.light ? '#fff' : '#092736')
    }
    if (drawFormula) {
      const hasStereo = kind === 'mirror' || kind === 'cis' || (kind === 'same' && a.r.v.length > 1)
      const decorate = opts.reveal && kind === 'structure'
      diagram(
        g,
        obj.r,
        { x: left + padding * 0.46, y: y + h - bh + 2, w: fw - padding * 0.92, h: bh - 5 },
        {
          reverse: !hasStereo && k === 1,
          flip: !hasStereo && k === 1,
          variant: obj.v,
          stereo: hasStereo,
          dark: !opts.light,
          max: mini ? 61 : Math.max(89, w * 0.129),
          bonds: decorate ? (k ? match.right : match.left) : [],
        },
      )
    }
  }
  return screens
}
export const colors = { wet: '#50daca', gas: '#ffbc65', ice: '#93c6ff', boil: '#ffd181', melt: '#ace4f7' }
const cycle = (v) => Math.abs((((v % 2) + 2) % 2) - 1)
const fraction = (v) => v - Math.floor(v)
const random = (i) => fraction(Math.sin((i + 0.71) * 117.238) * 4732.45)
// Schematic particle view, depth-sorted within a cylindrical volume. Counts,
// colours and speed illustrate the phase, never a measurement of density.
export function vessel(g, box, kind, t) {
  const { x, y, w, h } = box,
    cx = x + w / 2,
    rx = w * 0.47,
    ry = Math.min(rx * 0.19, h * 0.055)
  const top = y + ry + 2,
    base = y + h - ry - 3,
    d = base - top
  const hue = colors[kind],
    solid = kind === 'ice' || kind === 'melt',
    gas = kind === 'gas'
  const level = top + d * (kind === 'boil' ? 0.688 : 0.506)
  const ellipse = (cy, rad, fill, stroke = null, thick = 1) => {
    g.beginPath()
    g.ellipse(cx, cy, rad, (ry * rad) / rx, 0, 0, Math.PI * 2)
    if (fill) {
      g.fillStyle = fill
      g.fill()
    }
    if (stroke) {
      g.strokeStyle = stroke
      g.lineWidth = thick
      g.stroke()
    }
  }
  const glaze = (stops) => {
    const mat = g.createLinearGradient(cx - rx, 0, cx + rx, 0)
    for (const [u, v] of stops) mat.addColorStop(u, v)
    return mat
  }
  g.save()
  ellipse(base + 2, rx * 1.045, '#040d2299')
  ellipse(base, rx, hue + '24', '#a7dfea96', 1.38)
  ellipse(base - 1, rx * 0.875, '#0a263a84', hue + '99', 1.18)
  g.save()
  g.beginPath()
  g.ellipse(cx, top, rx, ry, 0, Math.PI, Math.PI * 2)
  g.lineTo(cx + rx, base)
  g.ellipse(cx, base, rx, ry, 0, 0, Math.PI)
  g.closePath()
  g.fillStyle = glaze([
    [0, '#f6faff40'],
    [0.08, '#c0eeff21'],
    [0.28, '#8bbee009'],
    [0.67, '#548ab115'],
    [0.94, '#ceeaff32'],
    [1, '#9cf4ff5e'],
  ])
  g.fill()
  g.strokeStyle = '#c4f9ff88'
  g.lineWidth = 1.22
  g.stroke()
  g.clip()
  if (!gas) {
    const liquid = g.createLinearGradient(cx, level, cx, base + ry)
    liquid.addColorStop(0, hue + '34')
    liquid.addColorStop(1, hue + '88')
    g.fillStyle = liquid
    g.fillRect(cx - rx, level, 2 * rx, d)
    ellipse(level, rx, hue + '42', hue + 'd2', 1.25)
  }
  const beads = []
  for (let i = 0; i < 24; i++) {
    const free = gas || (kind === 'boil' && i >= 12)
    const col = i % 6,
      row = Math.floor(i / 6),
      r = Math.min(w / 15.75, d / 16)
    const depth = free
      ? Math.sin(t * (0.61 + random(i + 55) * 0.83) + i * 1.734)
      : solid
        ? row % 2
          ? 0.48
          : -0.32
        : Math.sin(i * 5.489 + t * 0.82) * 0.56
    const wiggle = kind === 'ice' ? 0.016 : kind === 'melt' ? 0.09 : 0.237
    const px = free
      ? cycle(random(i) * 2 + t * (0.16 + random(i + 3) * 0.36))
      : (col + 0.525 + wiggle * Math.sin(t * 1.66 + i * 28.61)) / 6
    const py = free
      ? cycle(random(i + 33) * 2 + t * (0.17 + random(i + 12) * 0.39))
      : (row + 0.47 + wiggle * Math.cos(t * 1.813 + i * 5.269)) / (kind === 'boil' ? 2 : 4)
    const u = cx + (px - 0.5) * w * (free ? 0.79 - 0.33 * depth * depth : 0.858)
    const v = free
      ? top + ry + r + py * ((gas ? base : level) - top - ry * 2 - r * 2)
      : base - 2 - py * (base - level - 6) + depth * ry * 0.47
    const radius = r * (free ? 0.845 : 0.957) * (1 + 0.212 * depth)
    beads.push({ depth, u, v, radius })
  }
  beads.sort((a, b) => a.depth - b.depth)
  for (const { depth, u, v, radius: r } of beads) {
    const glow = g.createRadialGradient(u - r * 0.35, v - r * 0.415, 0.025 * r, u, v, r)
    glow.addColorStop(0, '#ffffff')
    glow.addColorStop(0.165, '#efffff')
    glow.addColorStop(0.358, hue)
    glow.addColorStop(0.69, hue + 'bd')
    glow.addColorStop(0.91, '#163b5cc7')
    glow.addColorStop(1, hue)
    g.globalAlpha = 0.825 + depth * 0.173
    disk(g, u, v, r, glow)
  }
  g.globalAlpha = 1
  const reflection = glaze([
    [0, '#ffffff48'],
    [0.035, '#ffffff18'],
    [0.07, '#ffffff07'],
    [0.1, '#ffffff70'],
    [0.132, '#ffffff24'],
    [0.172, '#ffffff02'],
    [0.64, '#ffffff00'],
    [0.81, '#ffffff0f'],
    [0.845, '#ffffff3a'],
    [0.964, '#ffffff02'],
    [1, '#ffffff6e'],
  ])
  g.fillStyle = reflection
  g.fillRect(cx - rx, top, 2 * rx, d + ry)
  g.fillStyle = '#eefcff8c'
  for (let j = 1; j <= 10; j++) {
    const pos = top + (0.07 + 0.077 * j) * d
    g.fillRect(cx + rx * 0.608, pos, j % 2 ? rx * 0.111 : rx * 0.186, 1)
  }
  g.restore()
  ellipse(top, rx, '#ffffff0c', '#e4f9ffb9', 1.36)
  ellipse(top, rx * 0.927, '#0a233b3c', '#c7ffff5e', 1)
  g.restore()
}
export function bathScene(g, box, work, view, opts = {}) {
  const { x, y, w, h } = box,
    { bath, temp } = work
  const hide = opts.hide,
    n = bath.rows.length,
    each = w / n,
    mini = each < 130
  const title = clamp(each * 0.087, 11, 19)
  const rowHeight = clamp(h * 0.082, 25, 47)
  if (!hide) {
    write(
      g,
      showT(temp),
      x + w * 0.5,
      y + rowHeight * 0.57,
      clamp(h * 0.08, 22, 44),
      '#f3fffb',
      740,
      'center',
    )
  }
  for (let k = 0; k < n; k++) {
    const f = bath.rows[k]
    const mid = x + each * (k + 0.5)
    const yy = y + (hide ? rowHeight * 0.62 : rowHeight * 1.74)
    const tagR = clamp(each * 0.097, 9, 16)
    tag(g, letters[k], mid, yy, tagR, '#dcf6ee')
    const iso = { q: qmul(roll(view.angle || 0, 0), startPose(f.r, f.v)), variant: f.v }
    const band = hide ? h * 0.49 : h * 0.31
    const frame = { x: mid - each * 0.453, y: yy + tagR + 10, w: each * 0.906, h: band - tagR - 12 }
    soloScene(g, frame, f.r, iso, {
      quality: opts.quality,
      mode: opts.mode || 'ball',
      h: opts.h,
      mark: false,
    })
    const by = frame.y + frame.h
    if (hide) {
      diagram(
        g,
        f.r,
        { x: mid - each * 0.465, y: by + 8, w: each * 0.93, h: y + h - by - 14 },
        { dark: true, stereo: true, variant: f.v, max: 91 },
      )
    } else {
      const v = phase(f, temp),
        wd = Math.min(each * 0.69, h * 0.255)
      const col = colors[v]
      const statusH = mini ? 31 : 44
      const bar = { x: mid - wd / 2, y: by + 7, w: wd, h: Math.max(16, y + h - by - statusH - 13) }
      vessel(g, bar, v, (view.time || 0) * (1 + 0.002 * (temp + 10)))
      write(
        g,
        phaseName[v],
        mid,
        y + h - statusH * 0.51,
        clamp(title + 2, 13, 23),
        col,
        700,
        'center',
        each - 5,
      )
    }
  }
}
