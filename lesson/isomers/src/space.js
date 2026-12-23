// Right-handed molecular coordinates. A unit quaternion [w,x,y,z] gives a
// proper rotation, never a reflection. Y points up. Projection negates Y once.
export const I = [1, 0, 0, 0]
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
export const mix = (a, b, t) => a + t * (b - a)
export const ease = (t) => t * t * (3 - 2 * t)
export const plus = ([x, y, z], [u, v, w]) => [x + u, y + v, z + w]
export const minus = ([x, y, z], [u, v, w]) => [x - u, y - v, z - w]
export const mul = ([x, y, z], a) => [x * a, y * a, z * a]
export const dot = ([x, y, z], [u, v, w]) => x * u + y * v + z * w
export const cross = ([x, y, z], [u, v, w]) => [y * w - z * v, z * u - x * w, x * v - y * u]
export const dist = (p) => Math.hypot(...p)
export const unit = (p) => p.map((x) => x / (dist(p) || 1))
export const mean = (ps) => mul(ps.reduce(plus, [0, 0, 0]), 1 / ps.length)
export const norm = (q) => {
  const n = Math.hypot(...q) || 1
  return q.map((t) => t / n)
}
export const inv = ([w, x, y, z]) => [w, -x, -y, -z]
export function qmul([a, b, c, d], [e, f, g, h]) {
  return [
    a * e - b * f - c * g - d * h,
    a * f + b * e + c * h - d * g,
    a * g - b * h + c * e + d * f,
    a * h + b * g - c * f + d * e,
  ]
}
export const turn = (axis, rad) => [Math.cos(rad / 2), ...mul(unit(axis), Math.sin(rad / 2))]
export const roll = (x, y) => qmul(turn([0, 1, 0], x), turn([1, 0, 0], y))
export function rotate([w, x, y, z], [a, b, c]) {
  const tx = 2 * (y * c - z * b),
    ty = 2 * (z * a - x * c),
    tz = 2 * (x * b - y * a)
  return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx]
}
export function slerp(a, b, t) {
  let c = a.reduce((s, v, i) => s + v * b[i], 0)
  if (c < 0) {
    b = b.map((x) => -x)
    c *= -1
  }
  if (c > 0.9995) return norm(a.map((x, i) => mix(x, b[i], t)))
  const theta = Math.acos(clamp(c, -1, 1)),
    d = Math.sin(theta)
  return a.map((x, i) => (Math.sin((1 - t) * theta) * x + Math.sin(t * theta) * b[i]) / d)
}
export function onto(a, b) {
  a = unit(a)
  b = unit(b)
  const d = dot(a, b)
  if (d < -0.9999999) return turn(cross(a, Math.abs(a[0]) > 0.9 ? [0, 1, 0] : [1, 0, 0]), Math.PI)
  return norm([1 + d, ...cross(a, b)])
}
// Orient a vector along the horizontal, with an independent vector above it.
export function frame(x, y) {
  const a = onto(x, [1, 0, 0]),
    up = rotate(a, y)
  return norm(qmul(turn([1, 0, 0], -Math.atan2(up[2], up[1])), a))
}
export function rawXYZ(r, v = 0) {
  return r.v[v].xyz.map((p) => mul(p, 0.001))
}
export function twist(r, points, axis, theta) {
  const [i, j] = axis
  if (!r.b.some(([a, b, o]) => o === 1 && ((a === i && b === j) || (a === j && b === i))))
    throw Error('Single bond required')
  const right = new Set([j])
  for (const u of right) {
    for (const [a, b] of r.edges) {
      const n = a === u ? b : b === u ? a : -1
      if (n >= 0 && n !== i) right.add(n)
    }
  }
  const q = turn(minus(points[j], points[i]), theta)
  return points.map((p, k) => (right.has(k) ? plus(points[i], rotate(q, minus(p, points[i]))) : p))
}
const memo = new Map()
export function startPose(r, v = 0) {
  const key = r.id + '-' + v
  if (memo.has(key)) return memo.get(key)
  const ps = rawXYZ(r, v),
    end = minus(ps[r.row - 1], ps[0])
  let best = I,
    top = -Infinity
  if (r.v[v].axis) {
    const [a, b] = r.v[v].axis
    const c = r.adj[a].find(([j]) => j !== b)[0]
    best = qmul(roll(0.05, -0.26), frame(minus(ps[b], ps[a]), minus(ps[c], ps[a])))
  } else {
    // Sample a sphere and favour views with a readable carbon chain and few
    // projected occlusions. Computed once per compound, still freely rotatable.
    for (let i = 0; i < 210; i++) {
      const t = i * 2.39996322973,
        h = (i + 0.5) / 105 - 1,
        s = Math.sqrt(1 - h * h)
      const d = [Math.cos(t) * s, Math.sin(t) * s, h]
      const q = onto(d, [0, 0, 1]),
        [x, y] = rotate(q, end)
      const view = qmul(turn([0, 0, 1], -Math.atan2(y, x) + 0.14), q)
      const viewPs = ps.map((p) => rotate(view, p))
      let score = 0,
        mi = 1e8,
        ma = -1e8
      for (let j = 0; j < ps.length; j++) {
        const [px, py, pz] = viewPs[j]
        if (j < r.a.length) {
          mi = Math.min(mi, py)
          ma = Math.max(ma, py)
          if (r.id === 'p5b' && j === 4) score += py * 0.9
        }
        for (let k = 0; k < j; k++) {
          const a = viewPs[k]
          const gap = Math.sqrt((a[0] - px) ** 2 + (a[1] - py) ** 2)
          const heavy = j < r.a.length,
            both = k >= r.a.length
          const shortage = Math.max(0, (heavy ? 1.4 : both ? 0.78 : 0.99) - gap)
          score -= shortage * shortage * (heavy ? 15 : both ? 1.8 : pz > a[2] ? 5 : 1.6)
        }
      }
      score += Math.hypot(x, y) * 0.37 + (ma - mi) * 0.58
      if (score > top) {
        top = score
        best = view
      }
    }
  }
  memo.set(key, best)
  return best
}
// Horn absolute orientation, centred sets of heavy atom coordinates.
// Jacobi diagonalisation of a 4x4 symmetric matrix avoids the reflection
// ambiguity and the 180 degree edge cases of iterative power fitting.
export function properFit(source, target) {
  const m = Array.from({ length: 3 }, () => [0, 0, 0])
  for (let k = 0; k < source.length; k++)
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m[i][j] += source[k][i] * target[k][j]
  const [[xx, xy, xz], [yx, yy, yz], [zx, zy, zz]] = m
  const n = [
    [xx + yy + zz, yz - zy, zx - xz, xy - yx],
    [yz - zy, xx - yy - zz, xy + yx, xz + zx],
    [zx - xz, xy + yx, yy - xx - zz, yz + zy],
    [xy - yx, xz + zx, yz + zy, zz - xx - yy],
  ]
  const v = Array.from({ length: 4 }, (_, i) => [0, 1, 2, 3].map((j) => +(i === j)))
  for (let step = 0; step < 45; step++) {
    let i = 0,
      j = 1
    for (let a = 0; a < 4; a++)
      for (let b = a + 1; b < 4; b++)
        if (Math.abs(n[a][b]) > Math.abs(n[i][j])) {
          i = a
          j = b
        }
    if (Math.abs(n[i][j]) < 1e-12) break
    const t = 0.5 * Math.atan2(2 * n[i][j], n[j][j] - n[i][i]),
      c = Math.cos(t),
      s = Math.sin(t)
    for (const row of [...n, ...v]) {
      const a = row[i],
        b = row[j]
      row[i] = c * a - s * b
      row[j] = s * a + c * b
    }
    for (let k = 0; k < 4; k++) {
      const a = n[i][k],
        b = n[j][k]
      n[i][k] = c * a - s * b
      n[j][k] = s * a + c * b
    }
  }
  let k = 0
  for (let i = 1; i < 4; i++) if (n[i][i] > n[k][k]) k = i
  const q = norm(v.map((row) => row[k]))
  return {
    q,
    error: Math.sqrt(
      source.reduce((sum, p, i) => {
        const d = minus(rotate(q, p), target[i])
        return sum + dot(d, d)
      }, 0) / source.length,
    ),
  }
}
