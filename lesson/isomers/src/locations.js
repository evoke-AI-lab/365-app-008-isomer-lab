// These records are trees. For a marked root, sorting the complete labelled
// branches (including bond order) gives exact connectivity equivalence.
// Do not infer equivalence of stereochemical environments or of NMR shifts.
import { treeKey, identify, network } from './graph.js'
import records from '../art/monochloro.json' with { type: 'json' }
import { rawXYZ, dist, minus, unit, dot, clamp } from './space.js'
export function rooted(r, i, p = -1) {
  const children = r.adj[i]
    .filter(([j]) => j !== p)
    .map(([j, n]) => n + rooted(r, j, i))
    .sort()
  return r.a[i] + 'H' + r.h[i] + '[' + children.join('') + ']'
}
export function classesAt(r) {
  const groups = new Map()
  for (let i = 0; i < r.a.length; i++) {
    const k = rooted(r, i)
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k).push(i)
  }
  return [...groups.values()].sort((a, b) => b.length - a.length || a[0] - b[0])
}
export function chlorineAt(r, i) {
  if (r.family !== 'p' || !Number.isInteger(i) || r.a[i] !== 'C' || !r.h[i]) return null
  const a = [...r.a, 'Cl'],
    b = [...r.b, [i, r.a.length, 1]]
  return { key: treeKey(a, b), hit: identify(a, b) }
}
export function chlorineClasses(r) {
  if (r.family !== 'p') return []
  const groups = new Map()
  r.a.forEach((_, i) => {
    const v = chlorineAt(r, i)
    if (!v) return
    if (!groups.has(v.key)) groups.set(v.key, { ...v, sites: [] })
    groups.get(v.key).sites.push(i)
  })
  return [...groups.values()]
}
export function measurement(r, indices) {
  if (indices.length < 2 || indices.length > 3) return null
  const xyz = rawXYZ(r)
  if (new Set(indices).size !== indices.length || indices.some((i) => !xyz[i])) return null
  const [a, b, c] = indices.map((i) => xyz[i])
  const ab = minus(a, b)
  if (!c) return { value: dist(ab), unit: 'Å' }
  const bc = minus(c, b)
  return { value: (Math.acos(clamp(dot(unit(ab), unit(bc)), -1, 1)) * 180) / Math.PI, unit: '°' }
}

export function substituted(r, i) {
  const entry = records[r.id]?.[i]
  if (!entry) return null
  const a = [...r.a, 'Cl'],
    b = [...r.b, [i, r.a.length, 1]],
    { h, adj } = network(a, b)
  const host = h.flatMap((count, j) => Array(count).fill(j))
  const edges = [...b, ...host.map((j, n) => [j, a.length + n, 1])]
  return { a, b, h, adj, full: [...a, ...host.map(() => 'H')], v: [entry], edges, host }
}
