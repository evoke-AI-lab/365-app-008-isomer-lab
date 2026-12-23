// Path exercises are intentionally limited to the C4-C8 acyclic alkanes.
// All simple paths have unique endpoints in a tree. Never infer the parent
// from the orientation of the condensed formula or the imported atom IDs.
export function carbonPath(r, a, b) {
  if (r.a[a] !== 'C' || r.a[b] !== 'C') return []
  const walk = (n, prev) => {
    if (n === b) return [n]
    for (const [k] of r.adj[n]) {
      if (k === prev || r.a[k] !== 'C') continue
      const path = walk(k, n)
      if (path) return [n, ...path]
    }
    return null
  }
  return walk(a, -1) || []
}
export function branches(r, path) {
  return path.flatMap((id, i) =>
    r.adj[id].filter(([j]) => !path.includes(j)).map(([j]) => ({ via: j, pos: i + 1 })),
  )
}
export const locants = (r, p) => branches(r, p).map((z) => z.pos)
export function lex(a, b) {
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i]
  return a.length - b.length
}
export function chainStudy(r) {
  if (r.family !== 'p') throw Error('Alkanes only')
  const ends = r.adj.map((v, i) => (v.length === 1 ? i : -1)).filter((i) => i >= 0)
  const pairs = ends.flatMap((a, i) => ends.slice(i + 1).map((b) => carbonPath(r, a, b)))
  const length = Math.max(...pairs.map((p) => p.length))
  const longest = pairs.filter((p) => p.length === length)
  const most = Math.max(...longest.map((p) => branches(r, p).length))
  const best = longest
    .filter((p) => branches(r, p).length === most)
    .map((p) => {
      const rev = p.slice().reverse()
      return lex(locants(r, p), locants(r, rev)) > 0 ? rev : p
    })
  return { length, longest, most, best }
}
export const pairEqual = (p, t) =>
  p.length === t.length && p.every((x, i) => t[i] === x || (p[0] !== t[0] && t[p.length - i - 1] === x))
export function pathInfo(r, study, p) {
  const spots = locants(r, p),
    rev = locants(r, p.slice().reverse())
  return {
    spots,
    rev,
    longest: p.length === study.length,
    best: study.best.some((t) => pairEqual(t, p)),
    reverse: lex(spots, rev) > 0,
  }
}
// Search small square-lattice drawings. Favour a bend in a parent path, with
// no crossings, little crowding and short horizontal stretches on a phone.
export function bentGrid(r, variant = 0) {
  const n = r.a.length
  const order = [0]
  const parents = [-1]
  for (const i of order)
    for (const [j] of r.adj[i])
      if (!order.includes(j)) {
        order.push(j)
        parents[j] = i
      }
  const points = [[0, 0]]
  const results = []
  const dirs = [
    [1, 0],
    [0, 1],
    [0, -1],
    [-1, 0],
  ]
  function embed(index) {
    if (index === n) {
      const xs = points.map((p) => p[0]),
        ys = points.map((p) => p[1])
      const width = Math.max(...xs) - Math.min(...xs) + 1,
        height = Math.max(...ys) - Math.min(...ys) + 1
      if (width < height || height === 1) return
      let near = 0,
        corners = 0,
        straight = 1,
        max = 1
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < i; j++)
          if (!r.adj[i].some(([k]) => k === j) && Math.abs(xs[i] - xs[j]) + Math.abs(ys[i] - ys[j]) === 1)
            near++
        if (i && i < r.row) {
          if (ys[i] === ys[i - 1]) straight++
          else straight = 1
          max = Math.max(max, straight)
          if (i > 1 && xs[i] !== xs[i - 2] && ys[i] !== ys[i - 2]) corners++
        }
      }
      const score =
        near * 1.4 +
        Math.abs(corners - 2) * 0.7 +
        Math.abs(width / (height + 0.4) - 1.4) +
        Math.abs(height - 3) * 0.56 +
        Math.max(0, max - 4) * 1.9 +
        (max === r.row ? 2.7 : 0)
      results.push({ score, dots: points.slice() })
      return
    }
    const k = order[index],
      [x, y] = points[parents[k]]
    for (const [dx, dy] of dirs) {
      if (index === 1 && dx !== 1) continue
      const u = x + dx,
        v = y + dy
      if (points.some((p) => p && p[0] === u && p[1] === v)) continue
      points[k] = [u, v]
      embed(index + 1)
      points[k] = null
    }
  }
  embed(1)
  results.sort((a, b) => a.score - b.score)
  const xy = results[variant % Math.min(14, results.length)].dots
  const sorted = xy.map((_, i) => i).sort((a, b) => xy[a][1] - xy[b][1] || xy[a][0] - xy[b][0])
  const labels = xy.map((p, i) => 'ABCDEFGH'[sorted.indexOf(i)])
  return { xy, labels }
}
