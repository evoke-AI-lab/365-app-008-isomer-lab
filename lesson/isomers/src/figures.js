import { items } from './graph.js'
import { soloScene, duoScene, bathScene, letters, tag } from './scenes.js'
import { studio, write, roundRect, can } from './render.js'
import { startPose } from './space.js'
import { diagram } from './diagram.js'
import { phase, showT, phaseName, records } from './thermal.js'
import { courseNames, grade, maxScore } from './lessons.js'
import { answers } from './compare.js'

// Use the exact same graph, variant and rendering path as the laboratory.
// Paper figures have their own white background and no decorative interface.
export function figure(w, width = 1232, h = 540, { light = false, reveal = false, flat = true } = {}) {
  const c = can(width, h),
    g = c.getContext('2d')
  if (light) {
    g.fillStyle = '#f4f8f7'
    g.fillRect(0, 0, width, h)
  } else studio(g, width, h, { centred: true })
  const pad = width * 0.026,
    ink = light ? '#123442' : 'white',
    unit = width / 1200
  const box = { x: pad, y: pad, w: width - pad * 2, h: h - pad * 2 }
  const opts = { light, reveal, flat, quality: 1.42 }
  if (w.spec.mode === 'compare') {
    duoScene(g, box, w.pair, { align: 0 }, opts)
  } else if (w.spec.mode === 'build') {
    const r = items[w.spec.id]
    soloScene(g, { ...box, w: box.w * 0.47 }, r, { q: startPose(r) }, opts)
    diagram(
      g,
      r,
      { ...box, x: width * 0.51, w: box.w * 0.5 },
      { badges: true, dark: !light, max: 134 * unit },
    )
  } else {
    const n = w.bath.rows.length,
      step = box.w / n,
      tagH = 58 * unit
    w.bath.rows.forEach((row, i) => {
      const x = pad + i * step,
        mid = x + step / 2
      tag(
        g,
        letters[i],
        mid,
        pad + tagH * 0.39,
        23 * unit,
        light ? '#155e58' : '#b1f6e3',
        light ? 'white' : '#102e38',
      )
      const y = pad + tagH + 4 * unit
      const width2 = step * 0.9
      soloScene(
        g,
        { x: mid - width2 / 2, y, w: width2, h: (box.h - tagH) * 0.484 },
        row.r,
        { q: startPose(row.r, row.v), variant: row.v },
        opts,
      )
      const bottom = box.h - tagH
      diagram(
        g,
        row.r,
        { x: mid - width2 / 2, y: y + bottom * 0.51, w: width2, h: bottom * 0.35 },
        { stereo: true, variant: row.v, dark: !light, max: 109 * unit },
      )
      write(g, row.name, mid, h - pad - 17 * unit, unit * 29, ink, 650, 'center', step * 0.95)
    })
  }
  return c
}
export function insertFigure(target, w, params = {}) {
  const c = figure(w, params.width || 1400, params.height || 570, params)
  c.setAttribute('role', 'img')
  c.setAttribute('aria-label', params.alt || '題目模型和簡明結構式')
  target.replaceChildren(c)
}
function tile(g, id, x, y, W, H, k) {
  const r = items[id],
    edge = 12
  roundRect(g, x, y, W, H, 16, '#f4faf8')
  const small = H < 128
  const labelH = small ? 33 : 49
  if (!small && H > 178) write(g, String(k + 1).padStart(2, '0'), x + 17, y + 24, 20, '#486970', 630)
  diagram(g, r, { x: x + edge, y: y + 9, w: W - edge * 2, h: H - labelH - 14 }, { max: 129 })
  write(g, r.cn, x + W * 0.5, y + H - labelH * 0.57, small ? 20 : 25, '#143847', 710, 'center', W - 20)
}
const mint = '#8df2d5',
  white = '#f7fefa',
  soft = '#c9e1e2'
function rowTile(g, id, i, n) {
  const r = items[id],
    y = 289 + (i * 882) / n,
    h = 882 / n - 17
  roundRect(g, 54, y, 972, h, 23, '#f2f9f7')
  const opts = { quality: 1.55, h: true }
  const d = Math.min(h - 40, 209)
  soloScene(g, { x: 80, y: y + (h - d) / 2, w: 277, h: d }, r, { q: startPose(r) }, opts)
  const name = String(i + 1).padStart(2, '0') + '　' + r.cn
  write(g, name, 395, y + h * 0.174, 35, '#123643', 710, 'left', 585)
  write(g, r.en, 399, y + h * 0.338, 23, '#456362', 550, 'left', 554)
  diagram(g, r, { x: 388, y: y + h * 0.42, w: 587, h: h * 0.5 }, { max: 140 })
}
export function poster(s, { challenge = false, all = false } = {}) {
  const w = s.w,
    mode = w.spec.mode
  const c = can(1080, 1350),
    g = c.getContext('2d')
  studio(g, 1080, 1350, { centred: true })
  const text = (t, y, px, col = white, weight = 700) => write(g, t, 54, y, px, col, weight, 'left', 972)
  text('DD365　/　香港化學　　' + courseNames[mode], 75, 28, mint)
  write(g, w.code, 1026, 75, 33, white, 700, 'right')
  if (mode === 'build' && !challenge && all) {
    const n = w.ids.length
    text(w.g.f + '　' + w.g.title + '收集冊', 169, 62)
    text(
      '已收集 ' +
        n +
        ' / ' +
        w.g.ids.length +
        ' 款　　改接 ' +
        w.steps.length +
        ' 次　　重複 ' +
        w.repeat +
        ' 次',
      242,
      30,
      soft,
      580,
    )
    const cols = n === 1 ? 1 : n <= 4 ? 2 : 3
    const rows = Math.ceil(n / cols),
      H = Math.min(n === 1 ? 595 : 432, 884 / rows - 14)
    w.ids.forEach((key, i) => {
      if (n <= 3 && n > 1) return rowTile(g, key, i, n)
      const rest = n % cols,
        offset = rest && i >= n - rest ? (cols - rest) / 2 : 0
      tile(
        g,
        key,
        54 + (984 / cols) * ((i % cols) + offset),
        288 + Math.floor(i / cols) * (H + 14),
        984 / cols - 14,
        H,
        i,
      )
    })
    text('每款只計一種原子連接方式，立體排列不另計。', 1229, 27, soft, 530)
  } else if (mode === 'build' && !challenge) {
    const r = items[w.cursor],
      q = records[r.id]
    text(r.cn, 177, 65)
    text(r.f + '　·　' + r.en, 249, 35, soft, 550)
    soloScene(g, { x: 77, y: 307, w: 926, h: 521 }, r, { q: startPose(r) }, { quality: 1.42 })
    roundRect(g, 54, 874, 972, 270, 23, '#f3f8f6')
    diagram(g, r, { x: 88, y: 899, w: 904, h: 220 }, { max: 175 })
    text(
      q
        ? '正常沸點約 ' + showT(q.bp) + '　·　25°C，1 標準大氣壓為' + phaseName[phase(q, 25)]
        : '分子式相同，還有哪些接法？',
      1215,
      34,
      mint,
    )
  } else if (mode === 'heat' && !challenge) {
    text(w.bath.f + '　·　1 標準大氣壓', 162, 48)
    bathScene(g, { x: 35, y: 215, w: 1010, h: 624 }, w, { time: 3.25 }, { quality: 1.55 })
    const gap = Math.min(97, 354 / w.bath.rows.length)
    w.bath.rows.forEach((r, i) => {
      const y = 876 + i * gap
      write(g, letters[i] + '　' + r.name, 63, y, gap * 0.395, white, 680, 'left', 488)
      write(g, '正常沸點約 ' + showT(r.bp), 1004, y, gap * 0.36, soft, 550, 'right', 426)
    })
    text('粒子示意圖，按 NIST 熔沸點估算純物質物態。', 1243, 26, mint)
  } else {
    const q =
      mode === 'compare'
        ? '旋轉後仍是同一個分子嗎？'
        : mode === 'heat'
          ? showT(w.spec.temp) + '，各自呈甚麼物態？'
          : w.g.f + '　有多少種接法？'
    text(q, 186, 60)
    const f = figure(w, 1080, 730, { reveal: !challenge })
    g.save()
    roundRect(g, 41, 253, 998, 755, 35, null, '#d5f4fc70', 2)
    g.clip()
    g.drawImage(f, 41, 253, 998, 755)
    g.restore()
    if (!challenge && mode === 'compare') {
      text('你選擇　' + answers[w.chosen] + '　　答案　' + answers[w.pair.kind], 1071, 37, mint)
      text(w.pair.evidence[0], 1160, 47)
      text(
        '核對結果　' + grade(w) + ' / ' + maxScore(w) + '　·　打開同一題號，重看疊合。',
        1232,
        27,
        soft,
        550,
      )
    } else {
      const line =
        mode === 'compare'
          ? '同一分子　·　結構異構　·　順反異構　·　對映異構'
          : mode === 'heat'
            ? '1 標準大氣壓　·　先看結構，再預測物態'
            : w.g.scope
      text(line, 1080, 36, mint)
      text('打開「課堂挑戰」輸入 ' + w.code + '，試試你的判斷。', 1193, 32)
    }
  }
  g.fillStyle = '#bedace5c'
  g.fillRect(54, 1280, 972, 1)
  text('同一個分子？　  /　  DD365', 1315, 23, soft)
  write(
    g,
    'RDKit　·　' +
      (mode === 'heat' || (mode === 'build' && records[w.cursor] && !all) ? 'NIST WebBook' : '3D 模型'),
    1026,
    1315,
    22,
    soft,
    550,
    'right',
  )
  return c
}
