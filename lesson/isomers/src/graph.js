import table from '../art/molecules.json' with { type: 'json' }

// Only neutral, acyclic examples in the six named families are in scope.
export const families = {
  p: ['烷烴', '只計開鏈飽和碳氫化合物。', '改變一條支鏈的位置，嘗試縮短最長碳鏈。'],
  e: [
    '單烯烴',
    '只計算含一條 C=C 雙鍵的開鏈烯烴。環烷烴不計，順反異構體只計作一種連接方式。',
    '按「移雙鍵」嘗試新位置。形成雙鍵的兩個碳原子必須各有兩個價鍵可用。',
  ],
  o: ['醇與醚', '只計算開鏈飽和一元醇和醚。', '醇的氧原子連接一個碳原子和一個氫原子。試將一個末端甲基接到氧原子，建立醚的結構。'],
  d: [
    '醛與酮',
    '只計算開鏈飽和一元醛和酮，其他分子式相同的化合物不計算在內。',
    '試將以雙鍵相連的氧原子改接到鏈中連有兩個氫原子的碳原子。留意羰基旁邊是氫原子還是碳原子。',
  ],
  a: [
    '羧酸與酯',
    '只計算開鏈飽和一元羧酸和酯，其他分子式相同的化合物不計算在內。',
    '保留 C(=O)–O，將一個末端碳原子接到以單鍵相連的氧原子，嘗試把羧酸的結構改為酯的結構。',
  ],
  l: ['一氯代烷', '只計開鏈飽和一氯代烷。', '先移動氯原子，再改變碳骨架。從碳鏈另一端觀察，氯原子的位置會否重複？'],
}
export const atomic = { C: 4, O: 2, Cl: 1, H: 1 }
export const subscript = (s) => String(s).replace(/[0-9]/g, (n) => '₀₁₂₃₄₅₆₇₈₉'[+n])
export function network(atoms, bonds) {
  const adj = atoms.map(() => []),
    h = atoms.map((sym) => atomic[sym])
  for (const [a, b, n] of bonds) {
    adj[a].push([b, n])
    adj[b].push([a, n])
    h[a] -= n
    h[b] -= n
  }
  return { adj, h }
}
// A labelled tree is determined by its root and sorted, bond-labelled
// subtrees. Minimise over every root, not over the student's numbering.
export function treeKey(a, b) {
  if (!a.length || b.length !== a.length - 1) return ''
  const { adj, h } = network(a, b)
  if (h.some((v) => v < 0)) return ''
  const walk = (i, prev, seen) => {
    if (seen.has(i)) throw Error('cycle')
    seen.add(i)
    const children = adj[i]
      .filter(([j]) => j !== prev)
      .map(([j, v]) => v + walk(j, i, seen))
      .sort()
    return a[i] + '(' + children.join('') + ')'
  }
  try {
    const seen = new Set()
    walk(0, -1, seen)
    if (seen.size !== a.length) return ''
    return a.map((x, i) => walk(i, -1, new Set())).sort()[0]
  } catch {
    return ''
  }
}
export const adjacency = (r, i, j) => r.adj[i].find((x) => x[0] === j)?.[1] || 0
export function chain(r) {
  let longest = []
  function rec(i, path) {
    if (r.a[i] !== 'C') return
    const p = [...path, i]
    if (p.length > longest.length) longest = p
    for (const [j] of r.adj[i]) if (!p.includes(j)) rec(j, p)
  }
  r.a.forEach((_, i) => rec(i, []))
  return longest
}
export const collection = table.map((t, index) => {
  const { adj, h } = network(t.a, t.b)
  const ha = [],
    hb = [],
    host = []
  for (let i = 0; i < h.length; i++)
    for (let j = 0; j < h[i]; j++) {
      hb.push([i, t.a.length + ha.length, 1])
      ha.push('H')
      host.push(i)
    }
  const r = {
    ...t,
    index,
    adj,
    h,
    key: treeKey(t.a, t.b),
    full: [...t.a, ...ha],
    edges: [...t.b, ...hb],
    host,
    family: t.group[0],
    f: subscript(t.formula),
  }
  r.chain = chain(r)
  r.classes = t.a.reduce(
    (v, a, i) => {
      if (a === 'C') v[adj[i].filter(([j]) => t.a[j] === 'C').length]++
      return v
    },
    [0, 0, 0, 0, 0],
  )
  return r
})
export const items = Object.fromEntries(collection.map((r) => [r.id, r]))
const indices = new Map(collection.map((r) => [r.key, r]))
export const groups = Object.fromEntries(
  [...new Set(collection.map((t) => t.group))].map((key) => {
    const list = collection.filter((r) => r.group === key),
      [title, scope, hint] = families[key[0]]
    return [
      key,
      { key, title, scope, hint, f: list[0].f, formula: list[0].formula, list, ids: list.map((t) => t.id) },
    ]
  }),
)
export const short = (r, idx) => r.a[idx] + (idx + 1)
export function atomName(r, i, reverse = false) {
  const t = r.a[i],
    n = r.h[i]
  const h = n ? 'H' + (n === 1 ? '' : subscript(n)) : ''
  return reverse && n ? h + t : t + h
}
export function identify(a, b) {
  return indices.get(treeKey(a, b)) || null
}
export function sites(r, mode = 'end') {
  const result = []
  if (mode === 'double' && r.family === 'e') {
    const index = r.b.findIndex((t) => t[2] === 2)
    r.b.forEach(([i, j], t) => {
      if (t === index) return
      const edited = r.b.map(([a, b], u) => [a, b, u === t ? 2 : 1])
      const dest = identify(r.a, edited)
      if (dest?.group === r.group)
        result.push({ mode: 'double', from: index, to: t, dest: dest.id, edited, span: [i, j] })
    })
    return result
  }
  // Detach one terminal heavy atom and reconnect it with its original bond order.
  // Hydrogens are implicit during the edit. A legal move never changes family,
  // total valence, atom inventory or the number of connected components.
  for (let from = 0; from < r.a.length; from++) {
    if (r.adj[from].length !== 1) continue
    const [was, n] = r.adj[from][0]
    for (let to = 0; to < r.a.length; to++) {
      if (to === from || to === was || r.h[to] < n) continue
      const edited = [...r.b.filter(([a, b]) => a !== from && b !== from), [from, to, n]]
      const dest = identify(r.a, edited)
      if (dest?.group === r.group) result.push({ mode: 'end', from, to, was, n, dest: dest.id, edited })
    }
  }
  return result
}
for (const r of collection) r.moves = [...sites(r), ...(r.family === 'e' ? sites(r, 'double') : [])]
export const moveKey = (v) => (v.mode === 'double' ? 'D' : 'T') + v.from + v.to
export const byMove = (r, m) => r.moves.find((v) => moveKey(v) === m)
export const editLabel = (r, v) =>
  v.mode === 'double'
    ? '將雙鍵移到 ' + v.span.map((i) => i + 1).join('–')
    : '將 ' +
      (v.from + 1) +
      ' 號' +
      { C: '碳', O: '氧', Cl: '氯' }[r.a[v.from]] +
      ' 接到 ' +
      (v.to + 1) +
      ' 號'
export function reach(r, unseen) {
  const queue = [[r, []]],
    seen = new Set([r.id])
  for (let i = 0; i < queue.length; i++) {
    const [node, path] = queue[i]
    for (const op of node.moves) {
      if (seen.has(op.dest)) continue
      const next = [...path, op]
      if (unseen.includes(op.dest)) return next
      seen.add(op.dest)
      queue.push([items[op.dest], next])
    }
  }
  return []
}
export function mapAtoms(before, after, edges = before.b) {
  // Exact correspondence including both ends of every heavy-atom bond.
  // Prefer keeping old badge numbers if symmetric branches can exchange.
  const { adj } = network(before.a, edges)
  const order = before.a.map((_, i) => i).sort((i, j) => adj[j].length - adj[i].length || i - j)
  const result = before.a.map(() => -1),
    used = new Set()
  function visit(k) {
    if (k === order.length) return true
    const i = order[k]
    for (const j of [i, ...order.filter((x) => x !== i)]) {
      if (used.has(j) || before.a[i] !== after.a[j] || adj[i].length !== after.adj[j].length) continue
      if (adj[i].some(([u, n]) => result[u] >= 0 && adjacency(after, j, result[u]) !== n)) continue
      result[i] = j
      used.add(j)
      if (visit(k + 1)) return true
      result[i] = -1
      used.delete(j)
    }
    return false
  }
  return visit(0) ? result : null
}
export const describeVariant = (r, idx = 0) => {
  const v = r.v[idx]
  const prefix = { Z: '順式 · ', E: '反式 · ', R: '(R)-', S: '(S)-' }[v.tag] || ''
  return prefix + r.cn
}
export const bilingualKind = {
  烷烴: 'alkane',
  烯烴: 'alkene',
  醇: 'alcohol',
  醚: 'ether',
  醛: 'aldehyde',
  酮: 'ketone',
  羧酸: 'carboxylic acid',
  酯: 'ester',
  氯代烷: 'chloroalkane',
}
export const stateKey = (r, v = 0) => r.id + (v ? '2' : '')
export const getState = (id) => ({ r: items[id.slice(0, 3)], v: id.endsWith('2') ? 1 : 0 })
export const identifyState = (id) =>
  typeof id === 'string' &&
  /^[peloda]\d[a-r]2?$/.test(id) &&
  items[id.slice(0, 3)]?.v[Number(id.endsWith('2'))]
