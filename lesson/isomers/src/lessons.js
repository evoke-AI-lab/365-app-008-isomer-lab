import { collection, items, groups, getState, identifyState, byMove, reach, editLabel } from './graph.js'
import { cases, answers, pairing } from './compare.js'
import { baths, phase, phaseName, showT } from './thermal.js'

export const modeNames = { build: '建立異構體', compare: '疊合比較', heat: '沸點實驗' }
export const courseNames = { build: '集齊一組', compare: '分子辨認', heat: '先預測物態' }
export const starter = (g) => (g === 'p5' ? 'p5b' : groups[g].ids[0])
export const buildSpec = (id) => ({ mode: 'build', id })
export const pairSpec = ({ a, b, flex }) => ({ mode: 'compare', a, b, flex: !!flex })
export const heatSpec = (group, temp = baths[group].temp) => ({ mode: 'heat', group, temp })
export const initial = { build: buildSpec('p5b'), compare: pairSpec(cases[0]), heat: heatSpec('p5') }
export const primary = [
  'p5',
  'p6',
  'o2',
  'e4',
  'o4',
  'p4',
  'p7',
  'p8',
  'd3',
  'd4',
  'a2',
  'a3',
  'a4',
  'l3',
  'l4',
  'e5',
  'o3',
  'o5',
  'd5',
  'a5',
  'l5',
]
const allModels = collection.flatMap((r) => r.v.map((v, i) => r.id + (i ? '2' : '')))
const short = {
  B: primary.map((k) => buildSpec(starter(k))),
  M: cases.map(pairSpec),
  H: Object.keys(baths)
    .sort((x, y) => primary.indexOf(x) - primary.indexOf(y))
    .map((k) => heatSpec(k)),
}
export function sameLesson(a, b) {
  if (!a || !b || a.mode !== b.mode) return false
  return a.mode === 'build'
    ? a.id === b.id
    : a.mode === 'compare'
      ? a.a === b.a && a.b === b.b && !!a.flex === !!b.flex
      : a.group === b.group && a.temp === b.temp
}
function valid(s) {
  if (!s) return false
  if (s.mode === 'build') return typeof s.id === 'string' && Object.hasOwn(items, s.id)
  if (s.mode === 'compare')
    return !!(
      identifyState(s.a) &&
      identifyState(s.b) &&
      getState(s.a).r.group === getState(s.b).r.group &&
      (!s.flex || (s.a === 'p4a' && s.b === 'p4a'))
    )
  if (s.mode === 'heat') {
    const b = Object.hasOwn(baths, s.group) && baths[s.group]
    return b && Number.isInteger(s.temp) && s.temp >= b.min && s.temp <= b.max
  }
  return false
}
const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const pack = (i) => alphabet[i >> 5] + alphabet[i & 31]
const unpack = (t) => alphabet.indexOf(t[0]) * 32 + alphabet.indexOf(t[1])
const check = (t) => alphabet[[...t].reduce((m, c) => (m * 13 + alphabet.indexOf(c)) & 31, 1)]
export function lessonCode(s) {
  if (!valid(s)) throw Error('題目資料不完整')
  const lead = { build: 'B', compare: 'M', heat: 'H' }[s.mode]
  const pos = short[lead].findIndex((z) => sameLesson(z, s))
  const value =
    pos >= 0
      ? String(pos + 1).padStart(2, '0')
      : s.mode === 'build'
        ? 'X' + pack(items[s.id].index)
        : s.mode === 'compare'
          ? pack(allModels.indexOf(s.a)) + pack(allModels.indexOf(s.b))
          : pack(primary.indexOf(s.group)) + pack(s.temp + 50)
  const t = lead + value
  return t + check(t)
}
export function decodeLesson(raw) {
  if (typeof raw !== 'string' || raw.length > 30) return null
  const t = raw.toUpperCase().replace(/[-\s]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1')
  const k = t[0]
  if (
    !Object.hasOwn(short, k) ||
    ![4, 5, 6].includes(t.length) ||
    !Array.from(t).every((v) => alphabet.includes(v)) ||
    t.at(-1) !== check(t.slice(0, -1))
  )
    return null
  let s
  if (t.length === 4) s = short[k][Number(t.slice(1, 3)) - 1]
  else if (t.length === 5 && k === 'B' && t[1] === 'X') s = buildSpec(collection[unpack(t.slice(2, 4))]?.id)
  else if (t.length === 6) {
    const a = unpack(t.slice(1, 3)),
      b = unpack(t.slice(3, 5))
    if (k === 'M') s = pairSpec({ a: allModels[a], b: allModels[b] })
    if (k === 'H') s = heatSpec(primary[a], b - 50)
  }
  return valid(s) && lessonCode(s) === t ? { ...s } : null
}
export const casesFor = (mode) => short[{ build: 'B', compare: 'M', heat: 'H' }[mode]]
export function titleFor(s) {
  if (s.mode === 'build') {
    const r = items[s.id]
    return r.f + ' · ' + groups[r.group].title
  }
  if (s.mode === 'heat') return baths[s.group].f + ' · ' + showT(s.temp)
  return getState(s.a).r.f + ' · 兩個模型'
}
export function promptFor(s) {
  if (s.mode === 'build') return '使用同一個分子式，建立' + groups[items[s.id].group].title + '的所有結構。'
  if (s.mode === 'heat') return '在 1 標準大氣壓、' + showT(s.temp) + '的條件下，各物質呈甚麼物態？'
  return 'A 和 B 是同一個分子，還是一對異構體？'
}
const token = () =>
  Array.from(globalThis.crypto.getRandomValues(new Uint8Array(6)), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('')
export function session(spec) {
  const code = lessonCode(spec)
  const common = {
    spec: { ...spec },
    code,
    id: token(),
    reason: '',
    revealed: false,
    steps: [],
    chosen: '',
    guesses: [],
  }
  if (spec.mode === 'build')
    return { ...common, cursor: spec.id, ids: [spec.id], g: groups[items[spec.id].group], repeat: 0 }
  if (spec.mode === 'heat') return { ...common, bath: baths[spec.group], temp: spec.temp }
  return { ...common, pair: pairing(spec) }
}
export function commit(work, source, key) {
  if (!work.ids.includes(source) || work.steps.length >= 600) return null
  const op = byMove(items[source], key)
  if (!op) return null
  const fresh = !work.ids.includes(op.dest)
  if (fresh) work.ids.push(op.dest)
  else work.repeat++
  const action = { source, key, dest: op.dest, fresh }
  work.steps.push(action)
  work.cursor = op.dest
  work.revealed = work.ids.length === work.g.ids.length
  return action
}
export function undo(work) {
  const v = work.steps.pop()
  if (!v) return false
  if (v.fresh) work.ids.pop()
  else work.repeat--
  work.revealed = work.ids.length === work.g.ids.length
  work.cursor = v.source
  return true
}
export function nextStep(work) {
  const left = work.g.ids.filter((id) => !work.ids.includes(id))
  if (!left.length) return null
  return reach(items[work.cursor], left)
}
export function report(work) {
  const mode = work.spec.mode
  if (mode === 'build') return work.ids.map((id) => items[id].cn).join('、')
  if (mode === 'compare') return answers[work.pair.kind]
  return work.bath.rows
    .map((row, i) => String.fromCharCode(65 + i) + ' ' + phaseName[phase(row, work.spec.temp)])
    .join('　')
}
export const choicesFor = (work) => [
  'wet',
  'gas',
  'ice',
  ...['melt', 'boil'].filter((k) => work.bath.rows.some((q) => phase(q, work.spec.temp) === k)),
]
export function grade(work) {
  if (work.spec.mode === 'build') return work.ids.length
  if (work.spec.mode === 'compare') return Number(work.chosen === work.pair.kind)
  return work.bath.rows.reduce((n, r, i) => n + Number(phase(r, work.spec.temp) === work.guesses[i]), 0)
}
export function maxScore(work) {
  return work.spec.mode === 'build'
    ? work.g.ids.length
    : work.spec.mode === 'compare'
      ? 1
      : work.bath.rows.length
}
export function encodeWork(w) {
  const body =
    w.spec.mode === 'build'
      ? { current: w.cursor, moves: w.steps.map((v) => v.source + v.key) }
      : w.spec.mode === 'compare'
        ? { choice: w.chosen }
        : { guesses: w.guesses }
  return JSON.stringify(
    { format: 'DD365-isomers/1', code: w.code, attempt: w.id, reason: w.reason, ...body },
    null,
    2,
  )
}
export function readWork(text) {
  const fail = () => {
    throw Error('紀錄格式或步驟無效')
  }
  if (typeof text !== 'string' || text.length > 48000) fail()
  let d
  try {
    d = JSON.parse(text)
  } catch {
    fail()
  }
  const spec = decodeLesson(d?.code)
  if (
    !spec ||
    d.format !== 'DD365-isomers/1' ||
    typeof d.attempt !== 'string' ||
    !/^[a-f0-9]{12}$/.test(d.attempt) ||
    typeof d.reason !== 'string' ||
    d.reason.length > 180
  )
    fail()
  const w = session(spec)
  w.id = d.attempt
  w.reason = d.reason
  if (spec.mode === 'build') {
    if (!Array.isArray(d.moves) || d.moves.length > 600) fail()
    for (const move of d.moves)
      if (typeof move !== 'string' || move.length !== 6 || !commit(w, move.slice(0, 3), move.slice(3))) fail()
    if (!w.ids.includes(d.current)) fail()
    w.cursor = d.current
  } else if (spec.mode === 'compare') {
    if (typeof d.choice !== 'string' || !Object.hasOwn(answers, d.choice)) fail()
    w.chosen = d.choice
    w.revealed = true
  } else {
    if (
      !Array.isArray(d.guesses) ||
      d.guesses.length !== w.bath.rows.length ||
      d.guesses.some((v) => !choicesFor(w).includes(v))
    )
      fail()
    w.guesses = d.guesses
    w.revealed = true
  }
  return w
}
export function consolidate(works, code) {
  const rows = new Map()
  let other = 0,
    repeat = 0
  for (const w of works) {
    if (w.code !== code) {
      other++
      continue
    }
    const old = rows.get(w.id)
    if (old) repeat++
    if (!old || w.steps.length >= old.steps.length) rows.set(w.id, w)
  }
  return { rows: [...rows.values()], other, repeat, code }
}
export function traceLabels(w) {
  return w.steps.map((t, i) => ({
    index: i + 1,
    from: items[t.source].cn,
    change: editLabel(items[t.source], byMove(items[t.source], t.key)),
    to: items[t.dest].cn,
    result: t.fresh ? '新結構' : '已收集',
  }))
}
