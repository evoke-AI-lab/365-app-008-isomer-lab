import { getState, groups, describeVariant } from './graph.js'

// Selected factual values, each traceable to an individual NIST record.
// CAS digits, normal boiling point in K, half-width for the classroom
// "near" band, melting point in K only when in range, its half-width.
// Never interpolate missing isomers or estimate properties from shape.
export const data = {
  p4a: ['106978', 273, 1],
  p4b: ['75285', 262, 2],
  p5a: ['109660', 309.2, 0.2],
  p5b: ['78784', 301.1, 0.2],
  p5c: ['463821', 282.6, 0.5, 255, 3],
  p6a: ['110543', 341.9, 0.3],
  p6b: ['107835', 334, 1],
  p6c: ['96140', 336.4, 0.4],
  p6d: ['75832', 322.9, 0.1],
  p6e: ['79298', 331.2, 0.2],
  e4a: ['106989', 266.8, 0.5],
  e4b: ['590181', 276.84, 0.08],
  e4b2: ['624646', 274.2, 0.5],
  e4c: ['115117', 266.7, 0.7],
  o2a: ['64175', 351.5, 0.2],
  o2b: ['115106', 248.25, 1],
  d3a: ['123386', 322, 2],
  d3b: ['67641', 329.3, 0.3],
  d4a: ['123728', 348, 2],
  d4b: ['78842', 336, 2],
  d4c: ['78933', 353, 1],
  a2a: ['64197', 391.2, 0.6, 289.6, 0.5],
  a2b: ['107313', 305, 1],
  a3a: ['79094', 414, 1],
  a3b: ['79209', 330, 0.9],
  a3c: ['109944', 327, 1],
}
const facts = {
  p4: [
    -5,
    30,
    '兩種丁烷在 −5°C 時有甚麼分別？',
    '兩種分子的質量相同。異丁烷的分子形狀較緊湊，分子之間有效接觸的機會通常較少，整體色散力較弱，正常沸點較低。',
  ],
  p5: [
    25,
    45,
    '分子式都是 C₅H₁₂，室溫下都是液體嗎？',
    '分子式相同的烷烴中，支化會令分子形狀較緊湊，通常會減少分子間的有效接觸。因此，整體色散力較弱，沸點較低。熔點還受晶體堆積方式影響。試將溫度調至 −30°C。',
  ],
  p6: [
    55,
    80,
    '五種己烷中，有多少種在 55°C 時呈氣態？',
    '2,2-二甲基丁烷和 2,3-二甲基丁烷同樣有兩個甲基分支，但沸點並不相同。單憑支鏈數目不足以排列沸點的高低，還須比較分子形狀。',
  ],
  e4: [
    2,
    30,
    '雙鍵兩側的排列改變後，物態有何不同？',
    '順式和反式丁-2-烯的原子連接相同，空間排列不同，沸點相差約 2.6°C。物性表分開列出兩者，建立結構時只計作一種連接方式。',
  ],
  o2: [
    25,
    95,
    '同樣含氧，為甚麼沸點相差超過 100°C？',
    '乙醇含 O–H 鍵，純乙醇的分子之間可以形成氫鍵。甲氧基甲烷又稱二甲醚，不含 O–H 鍵，其純物質的分子之間不能以這種方式形成氫鍵。',
  ],
  d3: [
    52,
    75,
    '同樣含有 C=O，在 52°C 時各呈甚麼物態？',
    '丙醛的羰基位於鏈端，丙酮的羰基碳連接兩個碳原子。兩者均含極性羰基，須查閱數據核對沸點，不能單憑氧原子數目判斷。',
  ],
  d4: [
    69,
    95,
    '兩種醛和一種酮，哪一種最先沸騰？',
    '先比較直鏈和支鏈的醛，再比較醛和酮。三者均含羰基，連接方式和分子形狀都會影響分子間的作用力。',
  ],
  a2: [
    45,
    135,
    '同樣含兩個氧原子，在 45°C 時有甚麼分別？',
    '乙酸含有羧基，分子之間可以形成氫鍵。甲酸甲酯不含 O–H 鍵，正常沸點低得多。試將溫度調至 5°C，再留意乙酸的熔點。',
  ],
  a3: [
    75,
    155,
    '兩種酯和一種酸，在 75°C 時有甚麼分別？',
    '兩種酯均不含 O–H 鍵，沸點較接近。丙酸的羧基能在分子之間形成氫鍵，正常沸點明顯較高。',
  ],
}
const roundK = (k) => Math.round((k - 273.15 + 1e-8) * 10) / 10
export const records = Object.fromEntries(
  Object.entries(data).map(([key, [cas, k, margin, f, mf]]) => {
    const { r, v } = getState(key)
    return [
      key,
      {
        key,
        r,
        v,
        cas,
        k,
        margin,
        f,
        mf,
        bp: roundK(k),
        mp: f ? roundK(f) : null,
        name: describeVariant(r, v),
        url: 'https://webbook.nist.gov/cgi/cbook.cgi?ID=C' + cas + '&Mask=4',
      },
    ]
  }),
)
export const baths = Object.fromEntries(
  Object.entries(facts).map(([id, [temp, max, question, why]]) => {
    const rows = Object.values(records).filter((w) => w.r.group === id)
    return [
      id,
      {
        ...groups[id],
        rows,
        temp,
        min: id === 'o2' ? -40 : id === 'e4' ? -15 : ['d3', 'd4', 'a2', 'a3', 'p6'].includes(id) ? 0 : -35,
        max,
        question,
        why,
      },
    ]
  }),
)
export const defaultBath = 'p5'
export const showT = (n) => String(n).replace('-', '−') + '°C'
export const briefT = (n) => String(n).replace('-', '−') + '°'
export const phaseName = { ice: '固態', wet: '液態', gas: '氣態', melt: '近熔點', boil: '近沸點' }
export function phase(value, t) {
  const k = t + 273.15
  if (value.f) {
    if (Math.abs(k - value.f) <= Math.max(value.mf, 0.5) + 1e-8) return 'melt'
    if (k < value.f) return 'ice'
  }
  if (Math.abs(k - value.k) <= Math.max(value.margin, 0.5) + 1e-8) return 'boil'
  return k > value.k ? 'gas' : 'wet'
}
export const note = '根據純物質在 1 標準大氣壓下的熔點和沸點，估算指定溫度下的穩定物態。接近相變溫度時會另加標示。'
export function readout(bath, t) {
  const current = bath.rows.map((q) => phase(q, t))
  return ['ice', 'wet', 'gas', 'melt', 'boil']
    .map((k) => [k, current.filter((v) => v === k).length])
    .filter(([, n]) => n)
    .map(([k, n]) => n + ' 款' + phaseName[k])
    .join(' · ')
}
