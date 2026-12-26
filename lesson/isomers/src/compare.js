import { getState, adjacency, subscript } from './graph.js'
import { I, rawXYZ, properFit, twist, roll, qmul, startPose } from './space.js'

export const cases = [
  ['p5b', 'p5b', '換個角度'],
  ['p5b', 'p5c', '分子式相同，外觀不同'],
  ['p4a', 'p4a', '繞單鍵轉動', true],
  ['e4b', 'e4b2', '雙鍵兩側'],
  ['o4b', 'o4b2', '觀察鏡像'],
  ['o2a', 'o2b', '氧與哪些原子相連？'],
  ['p6b', 'p6c', '分支在哪裏？'],
  ['l4b', 'l4b2', '氯和氫'],
  ['d3a', 'd3b', '羰基位置'],
  ['a3b', 'a3c', '氧原子的兩側'],
  ['e5b2', 'e5b', '多一個碳原子'],
  ['p7h', 'p7h', '三條支臂'],
  ['e4a', 'e4b', '同一條碳鏈'],
  ['p6e', 'p6d', '兩個分支'],
  ['o4a', 'o4b', '羥基位置'],
  ['a2a', 'a2b', '兩個氧原子'],
  ['o4b2', 'o4b2', '同一隻手？'],
  ['e4b2', 'e4b2', '轉動雙鍵分子'],
  ['p8k', 'p8q', '找出最長碳鏈'],
  ['l5b', 'l5g', '五個碳原子'],
  ['d5a', 'd5d', '醛的碳骨架'],
  ['o5b', 'o5b2', '手性中心'],
  ['a4c', 'a4d', '酯的兩側'],
  ['e5d', 'e5d', '反向觀察'],
].map(([a, b, title, flex = false], index) => ({ a, b, title, flex, index }))
export const answers = { same: '同一分子', structure: '結構異構', cis: '順反異構', mirror: '對映異構' }
export function relation(a, b) {
  if (a.r.formula !== b.r.formula) return 'other'
  if (a.r.key !== b.r.key) return 'structure'
  if (a.v === b.v) return 'same'
  return a.r.v[a.v].axis ? 'cis' : 'mirror'
}
const cache = new Map()
export function align(a, b) {
  const id = a.r.id + a.v + '-' + b.r.id + b.v
  if (cache.has(id)) return cache.get(id)
  const r = a.r,
    t = b.r,
    na = r.a.length
  const X = rawXYZ(r, a.v).slice(0, na),
    Y = rawXYZ(t, b.v).slice(0, na)
  const perm = r.a.map(() => -1)
  let best = null
  // Maximise the number of conserved, labelled heavy atom bonds. Among
  // equally good correspondences minimise RMS displacement under rotation.
  // Structure identity itself is determined by connectivity and configuration.
  const rank = r.a.map((_, i) => i).sort((i, j) => r.adj[j].length - r.adj[i].length)
  const candidates = r.a.map((e) => t.a.map((v, i) => (v === e ? i : -1)).filter((i) => i >= 0))
  function visit(k, mask, loss) {
    if (best && loss > best.loss) return
    if (k === na) {
      const { q, error } = properFit(
        perm.map((i) => Y[i]),
        X,
      )
      if (!best || loss < best.loss || (loss === best.loss && error < best.error - 1e-10))
        best = { q, error, loss, map: perm.slice() }
      return
    }
    const i = rank[k]
    for (const j of candidates[i]) {
      if (mask & (1 << j)) continue
      perm[i] = j
      let hits = 0
      for (const [u, n] of r.adj[i]) if (perm[u] >= 0 && adjacency(t, j, perm[u]) !== n) hits++
      visit(k + 1, mask | (1 << j), loss + hits)
      perm[i] = -1
    }
  }
  if (r.key === t.key) {
    const map = r.a.map((_, i) => i)
    best = { map, loss: 0, ...(a.v === b.v ? { q: I, error: 0 } : properFit(Y, X)) }
  } else visit(0, 0, 0)
  if (!best) throw Error('Molecules must have the same chemical formula')
  best.inv = t.a.map((_, i) => best.map.indexOf(i))
  const diff = (r, t, map) =>
    r.b.map(([i, j, n], k) => (adjacency(t, map[i], map[j]) === n ? -1 : k)).filter((v) => v >= 0)
  best.left = diff(r, t, best.map)
  best.right = diff(t, r, best.inv)
  cache.set(id, best)
  return best
}
function armSizes(r) {
  const walk = (i, parent) => 1 + r.adj[i].reduce((n, [j]) => n + (j === parent ? 0 : walk(j, i)), 0)
  return r.adj.flatMap((links, i) =>
    links.length > 2
      ? [
          links
            .map(([j]) => walk(j, i))
            .sort()
            .join('、'),
        ]
      : [],
  )
}
export function substituents(r, centre) {
  const groups = []
  for (const [j] of r.adj[centre]) {
    const atoms = { C: 0, H: 0, O: 0, Cl: 0 }
    function rec(i, parent) {
      atoms[r.a[i]]++
      atoms.H += r.h[i]
      for (const [n] of r.adj[i]) if (n !== parent) rec(n, i)
    }
    rec(j, centre)
    let text = Object.entries(atoms)
      .filter(([, n]) => n)
      .map(([e, n]) => e + (n === 1 ? '' : n))
      .join('')
    if (text === 'HO') text = 'OH'
    groups.push(subscript(text))
  }
  if (r.h[centre]) groups.push('H')
  return groups
}
function proof(a, b, kind, flex, match) {
  const r = a.r,
    t = b.r
  switch (kind) {
    case 'same':
      return flex
        ? [
            '繞單鍵轉回原位',
            'B 繞中間的 C–C 單鍵轉動了 120°。兩個模型的原子連接相同，空間排列不同，屬於同一化合物的不同構象。',
            '先對齊兩個模型中間的碳原子，再繞單鍵轉回原位。請分辨旋轉整個分子和只讓一部分繞單鍵轉動這兩種操作。',
          ]
        : [
            '旋轉後即可疊合',
            '兩個模型只是擺放方向不同。對齊後，每個原子和每條鍵都有對應位置。',
            '從結構式的另一端開始編號，原子的連接方式和立體排列都沒有改變。旋轉整個模型不會產生新的異構體。',
          ]
    case 'cis':
      return [
        '兩個甲基在同側還是相對兩側？',
        '兩個模型中碳原子的連接方式完全相同。A ' +
          (a.v ? '是反式，B 是順式。' : '是順式，B 是反式。') +
          'C=C 雙鍵限制了繞鍵旋轉。',
        '觀察雙鍵兩端各一個氫原子。兩者在同一側為順式，在相對兩側為反式。雙鍵兩端的碳原子必須各自連接兩種不同的基團，才有這種分別。',
      ]
    case 'mirror': {
      const centre = r.v[a.v].centre
      const labels = substituents(r, centre)
      const links = new Set(labels).size === 4 ? labels.join('、') : '四種不同的基團'
      return [
        '鏡像旋轉後仍不能疊合',
        '手性碳連接 ' + links + '。兩種排列互為鏡像，單靠旋轉整個模型無法使兩者完全疊合。',
        '盡量對齊兩條互相對應的鍵，留意另外兩條鍵的位置。粗楔指向前方，虛楔指向後方。R 和 S 只標示絕對構型，並不代表旋光方向。',
      ]
    }
    default: {
      const extra =
        '兩個模型的分子式均為 ' +
        r.f +
        '，即使重新編號，仍有 ' +
        match.loss +
        ' 條非氫原子之間的鍵無法逐一對應。橙線標示其中一種最佳配對下的差異。'
      if (r.kind !== t.kind)
        return [
          '官能基不同',
          'A 是' +
            r.kind +
            '，B 是' +
            t.kind +
            '。' +
            (r.family === 'o'
              ? '醇含有 O–H 鍵，醚的氧原子則連接兩個碳原子。'
              : r.family === 'd'
                ? '醛的羰基碳連接氫原子，酮的羰基碳連接兩個碳原子。'
                : '羧酸有 –COOH，酯有 –C(=O)–O–C。'),
          extra,
        ]
      if (r.chain.length !== t.chain.length)
        return [
          '最長連續碳鏈不同',
          'A 的最長連續碳鏈有 ' +
            r.chain.length +
            ' 個碳原子，B 有 ' +
            t.chain.length +
            ' 個。計算時不能經過氧原子，也不能重複經過同一個碳原子。',
          extra,
        ]
      if (r.family === 'p') {
        const left = armSizes(r),
          right = armSizes(t)
        if (left.length === 1 && right.length === 1 && left[0] !== right[0])
          return [
            '從分支點向外數',
            '移除分支點的碳原子後，A 的三條支鏈分別有 ' + left[0] + ' 個碳原子，B 則有 ' + right[0] + ' 個。將圖反轉不會改變這個分佈。',
            extra,
          ]
        if (r.classes[4] !== t.classes[4])
          return [
            '分支點的碳原子與多少個碳原子相連？',
            'A 有 ' +
              r.classes[4] +
              ' 個碳原子直接連接另外四個碳原子。B 有 ' +
              t.classes[4] +
              ' 個。改變方向不會改變相鄰原子的數目。',
            extra,
          ]
      }
      const label = {
        e: '比較 C=C 雙鍵的位置和兩端的分支。',
        o: '沿碳鏈找出氧原子，觀察它與哪個碳原子相連。',
        a: '數一數以單鍵相連的氧原子兩側各有多少個碳原子，再核對分支。',
        d: '比較羰基的位置和兩側的碳鏈。',
        l: '先找出氯原子，再從與它相連的碳原子開始數分支。',
        p: '比較分支位置和碳鏈。',
      }[r.family]
      return ['連接方式不同', label + ' 改變視角不會改變原子之間的連接方式。', extra]
    }
  }
}
export function pairing(input) {
  const a = getState(input.a),
    b = getState(input.b)
  const kind = relation(a, b),
    match = align(a, b)
  const qa = startPose(a.r, a.v),
    qb = kind === 'same' ? qmul(roll(2.41, -0.58), qa) : startPose(b.r, b.v)
  const pointsA = rawXYZ(a.r, a.v),
    pointsB = rawXYZ(b.r, b.v)
  const flex = !!input.flex && a.r.id === 'p4a' && kind === 'same'
  const rotB = (angle) => (flex ? twist(b.r, pointsB, [1, 2], (angle * Math.PI) / 180) : pointsB)
  const evidence = proof(a, b, kind, flex, match)
  if (kind === 'cis' && a.r.group === 'e5') evidence[0] = '兩個氫原子在哪一側？'
  return { input, a, b, kind, match, qa, qb, pointsA, pointsB, flex, rotB, evidence }
}
