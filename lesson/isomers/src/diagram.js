import { atomName, network } from './graph.js'
import { write, roundRect, disk } from './render.js'

// Straighten the longest row. Branches stay attached to their atom, even
// when the student redraws a structure from the opposite end.
export function grid(r) {
  const xy = r.a.map((_, i) => (i < r.row ? [i, 0] : null))
  function limb(i, parent, sign) {
    xy[i] = [xy[parent][0], xy[parent][1] + sign]
    for (const [j] of r.adj[i]) if (!xy[j]) limb(j, i, sign)
  }
  for (let i = 0; i < r.row; i++) {
    const outside = r.adj[i].filter(([j]) => !xy[j])
    outside.sort((a, b) => b[1] - a[1] || a[0] - b[0])
    outside.forEach(([j], t) => limb(j, i, t ? 1 : -1))
  }
  return xy
}
export function labelsFor(r, coords) {
  return r.a.map((x, i) => {
    if (!r.h[i]) return x
    const points = r.adj[i].map(([j]) => coords[j])
    const flip = points.length === 1 && points[0][0] > coords[i][0] + 0.12
    return atomName(r, i, flip)
  })
}
export function diagramLayout(r, box, opt = {}) {
  const v = r.v[opt.variant || 0]
  const stereo = !!(opt.stereo && v.flat)
  const raw = opt.raw || (stereo ? v.flat.map(([x, y]) => [x / 1500, y / 1500]) : grid(r))
  const points = raw.map(([x, y]) => [opt.reverse ? -x : x, opt.flip ? -y : y])
  const labels = labelsFor(r, points)
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1])
  const left = Math.min(...xs),
    top = Math.min(...ys),
    cols = Math.max(...xs) - left,
    rows = Math.max(...ys) - top
  const badges = opt.badges
  const dy = stereo ? 0.88 : badges ? 0.87 : 0.78
  const step = Math.min(
    opt.max || 110,
    box.w / (cols + (stereo ? 1.04 : 0.84)),
    box.h / (rows * dy + (badges ? 0.91 : 0.59)),
  )
  const fs = step * (stereo ? 0.233 : badges ? 0.246 : 0.26)
  const x0 = box.x + (box.w - cols * step) / 2,
    y0 = box.y + (box.h - rows * dy * step) / 2 + (badges ? 0.055 * step : 0)
  const nodes = points.map(([x, y], i) => ({
    x: x0 + (x - left) * step,
    y: y0 + (y - top) * dy * step,
    label: labels[i],
    i,
    w: step * (labels[i].length >= 3 ? 0.58 : labels[i].length === 2 ? 0.47 : 0.36),
    h: step * 0.42,
  }))
  const edges = r.b.map(([a, b, n], i) => ({
    a,
    b,
    n,
    i,
    x: (nodes[a].x + nodes[b].x) / 2,
    y: (nodes[a].y + nodes[b].y) / 2,
  }))
  return { nodes, edges, step, fs, wedges: stereo ? v.wedge : [] }
}
function toEdge(n, dx, dy) {
  const t = Math.min(Math.abs((n.w * 0.494) / (dx || 1e-5)), Math.abs((n.h * 0.49) / (dy || 1e-5)))
  return { x: n.x + t * dx, y: n.y + t * dy }
}
export function link(g, a, b, n, width, color, wedge = 0) {
  const dx = b.x - a.x,
    dy = b.y - a.y
  const pa = toEdge(a, dx, dy),
    pb = toEdge(b, -dx, -dy)
  const len = Math.hypot(dx, dy) || 1
  const nx = dy / len,
    ny = -dx / len
  const line = (x, y, xx, yy, w) => {
    g.strokeStyle = color
    g.lineWidth = w
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(xx, yy)
    g.stroke()
  }
  if (wedge) {
    const f = width * 2.55
    if (wedge === 1) {
      g.fillStyle = color
      g.beginPath()
      g.moveTo(pa.x, pa.y)
      g.lineTo(pb.x + nx * f, pb.y + ny * f)
      g.lineTo(pb.x - nx * f, pb.y - ny * f)
      g.closePath()
      g.fill()
    } else
      for (let i = 1; i <= 6; i++) {
        const s = i / 6,
          x = pa.x + (pb.x - pa.x) * s,
          y = pa.y + (pb.y - pa.y) * s
        line(x - nx * f * s, y - ny * f * s, x + nx * f * s, y + ny * f * s, width * 0.68)
      }
  } else
    for (const t of n === 2 ? [-1, 1] : [0]) {
      const shift = t * width * 1.2
      line(pa.x + nx * shift, pa.y + ny * shift, pb.x + nx * shift, pb.y + ny * shift, width)
    }
}
export function diagram(g, r, box, opt = {}) {
  const fit = diagramLayout(r, box, opt)
  const { nodes, edges, step, fs, wedges } = fit
  const ink = opt.dark ? '#f5fffc' : '#163641',
    wire = opt.dark ? '#b4d7dc' : '#517078'
  const palette = opt.palette || {}
  const legal = opt.legal || []
  g.save()
  g.lineCap = 'round'
  for (const e of edges) {
    let a = nodes[e.a],
      b = nodes[e.b]
    const wedge = wedges.find(([i, j]) => (i === e.a && j === e.b) || (i === e.b && j === e.a))
    if (wedge && wedge[0] !== e.a) {
      const t = b
      b = a
      a = t
    }
    const hot = opt.bonds?.includes(e.i)
    const traced = opt.route?.includes(e.a) && opt.route?.includes(e.b)
    const edit = opt.double && opt.double.has(e.i)
    if (edit) disk(g, e.x, e.y, step * 0.187, '#d3f3ea', '#058173', 1.3)
    link(
      g,
      a,
      b,
      e.n,
      Math.max(0.9, step * (traced ? 0.069 : opt.skeleton ? 0.037 : 0.029)),
      traced ? '#008978' : hot ? (opt.dark ? '#ffbc60' : '#ce5705') : edit ? '#007467' : wire,
      wedge?.[2],
    )
  }
  for (const p of nodes) {
    const i = p.i,
      selected = i === opt.select,
      target = legal.includes(i),
      featured = opt.focus === i
    const purple = opt.violet === i
    const tint = purple
      ? '#e8e1ff'
      : selected
        ? '#ffd077'
        : target
          ? featured
            ? '#aaf1d8'
            : '#e1f6ee'
          : opt.dark
            ? '#163a49'
            : '#fff'
    if (opt.badges) {
      g.save()
      if (target && !featured) g.setLineDash([3, 2])
      roundRect(
        g,
        p.x - p.w / 2,
        p.y - p.h / 2,
        p.w,
        p.h,
        step * 0.104,
        tint,
        purple ? '#7955b6' : selected ? '#bc670b' : target ? '#007366' : opt.dark ? '#86a8af' : '#bcd0cc',
        featured ? 2.2 : selected ? 1.8 : 1.15,
      )
      g.restore()
    }
    const c =
      palette[i] ||
      (selected || target
        ? '#103744'
        : r.a[i] === 'O'
          ? opt.dark
            ? '#ff9186'
            : '#bb3829'
          : r.a[i] === 'Cl'
            ? opt.dark
              ? '#84f4b1'
              : '#057251'
            : ink)
    write(g, p.label, p.x, p.y + fs * 0.021, fs, c, 660, 'center', p.w * 0.93)
    if (opt.badges) {
      const id = opt.labels ? opt.labels[i] : opt.indices ? opt.indices[i] + 1 : i + 1
      const cx = p.x + p.w * 0.4,
        cy = p.y - p.h * 0.56
      disk(
        g,
        cx,
        cy,
        step * 0.118,
        purple ? '#58379e' : selected ? '#a45100' : target ? '#006d5d' : opt.dark ? '#3c6571' : '#537079',
        opt.dark ? '#0e2e3b' : 'white',
        1.15,
      )
      write(g, String(id), cx, cy + 0.2, step * 0.16, '#fff', 710, 'center')
    }
  }
  g.restore()
  return fit
}
// A reduced formula for the user's actual unnormalised graph. The layout
// chooses a longest path before numbering so a duplicate can be matched
// atom for atom without dropping the user's original atom identities.
export function reindex(r, move, mapping, dest) {
  const a = r.a.slice(),
    b = move.edited
  const { h, adj } = network(a, b)
  return { r: { ...r, a, b, adj, h }, raw: mapping.map((i) => grid(dest)[i]) }
}
export function locateDiagram(fit, x, y, double = false) {
  const pool = double ? fit.edges : fit.nodes
  let gap = Math.max(21, fit.step * (double ? 0.29 : 0.415)),
    best = -1
  for (const n of pool) {
    const d = Math.hypot(x - n.x, y - n.y)
    if (d < gap) {
      gap = d
      best = n.i
    }
  }
  return best
}
export function fitCanvas(c, quality = 2) {
  const w = c.clientWidth,
    h = c.clientHeight
  if (!w || !h) return null
  const ratio = Math.min(quality, 2600 / w, 2000 / h)
  const ww = Math.round(w * ratio),
    hh = Math.round(h * ratio)
  if (c.width !== ww || c.height !== hh) {
    c.width = ww
    c.height = hh
  }
  const g = c.getContext('2d')
  g.setTransform(ww / w, 0, 0, hh / h, 0, 0)
  g.clearRect(0, 0, w, h)
  return { g, w, h }
}
export function drawMini(c, r, opt = {}) {
  if (c.closest('dialog')) c.redrawDiagram = () => drawMini(c, r, opt)
  const target = fitCanvas(c)
  if (!target) return
  const { g, w, h } = target
  return diagram(g, r, { x: 0, y: 0, w, h }, opt)
}
