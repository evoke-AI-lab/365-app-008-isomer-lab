import { button as btn, brand, svg, esc } from './ui.js'
import { items, groups, byMove, editLabel, describeVariant, atomName } from './graph.js'
import { modeNames, grade, maxScore, choicesFor } from './lessons.js'
import { answers, cases } from './compare.js'
import { records, showT, phaseName, phase, readout } from './thermal.js'
import { letters } from './scenes.js'

const active = (x) => 'aria-pressed="' + !!x + '"'
const terms = {
  same: 'Same molecule',
  structure: 'Structural isomers',
  cis: 'Geometrical isomers',
  mirror: 'Enantiomers',
}
const symbols = { build: 'Boxes', compare: 'Blend', heat: 'Thermometer' }
export function shell() {
  return `<header class="mast"><div class="name"><span class="brand">${false ? '<a href="index.html" aria-label="返回第二週" title="返回第二週">' + brand + '</a>' : brand}</span><div><h1>同一個分子？</h1><p>DD365 <i>/</i> 香港化學</p></div></div>
 <nav aria-label="實驗模式">${Object.entries(modeNames)
   .map(([mode, label]) => btn('mode', label, symbols[mode], 'tab', 'data-mode="' + mode + '"'))
   .join('')}</nav>
 <div class="tools">${btn('challenge', '課堂挑戰', 'GraduationCap', 'light classroom') + btn('outputs', '匯出', 'Download', 'primary export') + btn('help', '研究與用法', 'BookOpen', 'plain researchBook', 'title="研究與用法"')}</div></header>
 <div class="lessonBar" role="region" aria-label="目前課題" hidden></div>
 <main><section class="scene" aria-label="三維實驗區"><canvas id="model" tabindex="0" aria-describedby="srmodel" aria-label="三維分子模型。拖動或用方向鍵轉動，Shift 配合方向鍵轉 B，加減號縮放，Home 回復視角。"></canvas>
 <div class="sr" id="srmodel"></div>
 <div class="over"></div></section><section class="panel" aria-label="實驗操作"><div id="work"></div></section></main>
 <footer class="bottom"><span>${svg('Atom', 16)} 三維模型由 RDKit 計算 <i>·</i> 物性取自 NIST Chemistry WebBook</span>${btn('data', '資料與限制', 'Info', 'text')}</footer>`
}
const iconPhase = { wet: 'Droplets', gas: 'Wind', ice: 'Snowflake', melt: 'Waves', boil: 'Waves' }
function hero(s) {
  const r = items[s.w.cursor]
  const f = records[r.id]
  const visible = f && !s.lock
  const t = 25
  return `<div class="naming"><h2>${esc(r.cn)}</h2><p>${r.id === 'e4b' ? '順式 · ' : ''}${esc(r.en)}</p></div>
 <div class="elementKey">${[...new Set([...r.a, ...(s.h ? ['H'] : [])])].map((a) => '<span><b class="el' + a + '"></b>' + { C: '碳', Cl: '氯', O: '氧', H: '氫' }[a] + '</span>').join('')}${s.pick >= 0 ? '<span><b class="elpick"></b>已選</span>' : ''}</div>
 ${
   visible
     ? `<button class="fact" data-act="seeHeat" aria-label="查看本組的沸點實驗"><div class="phase ${phase(f, t)}">${svg(iconPhase[phase(f, t)], 20)}<span>25°C <b>${phaseName[phase(f, t)]}</b></span></div><div>正常沸點約 ${showT(f.bp)}</div>${svg('ChevronRight', 16)}</button>`
     : '<div class="noFact">拖動以轉換角度 · 按原子對照結構式</div>'
 }
 `
}
export function stageText(s) {
  const solo = s.mode === 'build',
    pair = s.mode === 'compare',
    w = s.w
  const r = solo ? items[w.cursor] : pair ? w.pair.a.r : w.bath.rows[0].r
  const topic = pair ? r.f + '　·　A / B' : r.f + '　·　' + groups[r.group].title
  const select = s.lock
    ? '<div class="topic fixed">' + topic + '</div>'
    : btn('library', topic, 'Library', 'topic', 'title="換一組分子"')
  const overlay = solo ? hero(s) : ''
  const mode = s.mode === 'heat'
  let bottom = mode
    ? !s.lock || w.revealed
      ? '粒子分佈示意 · 1 標準大氣壓'
      : '先看結構式，再預測物態'
    : w.revealed && w.pair?.kind === 'mirror'
      ? '粗楔向前 · 虛楔向後'
      : w.revealed && w.pair?.kind === 'structure'
        ? '橙線標出不同接法'
        : '拖動 A 或 B，轉至另一面'
  if (!solo && !mode && s.aligned) bottom = w.pair.kind === 'same' ? '兩個模型重疊' : '青色 A · 橙色 B'
  return `<div class="mapHead">${select}<div class="seg" role="group" aria-label="顯示方式">${btn('ball', '球棍', '', 'glass', active(!s.full)) + btn('full', '空間填充', '', 'glass', active(s.full))}</div></div>
 ${overlay}
 <div class="mapFoot">
 ${solo ? '' : '<span class="caption">' + bottom + '</span>'}
 <div class="controls">
 ${btn('hydrogen', '顯示氫原子', '', 'glass square hbutton', active(s.h))}
 ${mode ? btn('particles', '粒子動畫', s.particles ? 'Pause' : 'Play', 'glass square', active(s.particles)) : btn('spin', '自動旋轉', 'Rotate3d', 'glass square', active(false))}
 ${btn('home', '回復視角', 'Focus', 'glass square')}
 </div></div>`
}
export function summary(s) {
  const w = s.w
  if (s.mode === 'heat')
    return w.bath.rows
      .map(
        (q, i) =>
          letters[i] + ' ' + q.name + (w.revealed || !s.lock ? ' ' + phaseName[phase(q, w.temp)] : ''),
      )
      .join('。')
  if (s.mode === 'compare')
    return w.pair.a.r.f + ' 兩個模型。' + (w.revealed ? answers[w.pair.kind] : '判斷兩個模型的關係。')
  const r = items[w.cursor]
  return (
    r.cn +
    ' ' +
    r.f +
    '。' +
    r.a
      .map(
        (_, i) =>
          i +
          1 +
          '號 ' +
          atomName(r, i) +
          ' 連接 ' +
          r.adj[i].map(([j, n]) => j + 1 + '號' + (n === 2 ? '雙鍵' : '')).join('和'),
      )
      .join('。')
  )
}
function shelf(w) {
  const n = w.g.ids.length
  return `<button class="shelf" data-act="collection"><b>${svg(w.revealed ? 'CheckCheck' : 'LibraryBig', 16)} ${w.revealed ? '已集齊' : '收集冊'} <span>${w.ids.length} / ${n}</span></b>${svg('ChevronRight', 14)}</button>`
}
const smallbtn = (action, label, icon, ex = '') => btn(action, label, icon, 'text', ex)
const reason = (w) =>
  `<label class="reason">你的理由是甚麼？<textarea id="reason" placeholder="可以寫下觀察到的線索。" maxlength="180">${esc(w.reason)}</textarea></label>`
function infoBox(s, r) {
  const w = s.w,
    op = s.tip
  if (s.edit === 'double') {
    return `<div class="cue"><b>想將 C=C 移到哪裏？</b><p>按綠圈標示的碳碳鍵。原來的雙鍵會變為單鍵。</p></div>`
  }
  if (s.pick >= 0) {
    const t = s.pick
    if (op)
      return `<div class="cue"><b>${w.steps.length === 0 && r.id === 'p5b' && !s.lock && op.from === 3 && op.to === 1 ? '改接一個碳原子後，仍是液體嗎？' : '試試這一步'}</b><p>${w.steps.length === 0 && r.id === 'p5b' && !s.lock && op.from === 3 && op.to === 1 ? '第 4 號是末端的 CH₃。將它從 3 號改接到 2 號，觀察 25°C 時的物態變化。' : s.helper || esc(w.g.hint)}</p></div>`
    return `<div class="cue"><b>已選 ${t + 1} 號 · ${atomName(r, t)}</b><p>按綠色位置改接。再按橙色的 ${t + 1} 號可取消選取。氫原子數目會按價數調整。</p></div>`
  }
  const v = s.last
  if (v) {
    const from = items[v.source],
      op = byMove(from, v.key),
      a = records[v.source],
      b = records[v.dest]
    let title = v.fresh ? '新結構 · ' + r.cn : '已收集這種結構'
    let note = v.fresh
      ? editLabel(from, op) +
        '。' +
        (from.kind !== r.kind
          ? '由' + from.kind + '變成' + r.kind + '，分子式不變。'
          : '檢查碳鏈和分支，找出下一種結構。')
      : '這種接法已在收集冊內。對照編號，找出重複之處。'
    const show = a && b && !s.lock && v.fresh
    if (show && phase(a, 25) !== phase(b, 25))
      title = '25°C · ' + phaseName[phase(a, 25)] + '和' + phaseName[phase(b, 25)]
    if (show) note = '分子式相同，兩種純物質的正常沸點分別約為 ' + showT(a.bp) + ' 和 ' + showT(b.bp) + '。'
    return `<div class="cue result ${v.fresh ? '' : 'repeat'}"><b>${svg(v.fresh ? 'CircleCheck' : 'Copy', 18)}${esc(title)}</b><p>${esc(note)}</p>${smallbtn('trace', '比較改接前後', 'ArrowLeftRight')}</div>`
  }
  return `<div class="cue"><b>${w.revealed ? '已集齊所有結構' : '選一個末端原子'}</b><p>${w.revealed ? '打開收集冊，逐款比較結構式。' : esc(w.g.hint)}</p></div>`
}
export function builderPanel(s) {
  const w = s.w,
    r = items[w.cursor],
    d = s.edit === 'double',
    op = s.tip
  const done = w.revealed
  let button = op
    ? btn('use', '試接到 ' + (op.to + 1) + ' 號', 'ArrowRight', 'primary full')
    : done
      ? btn('collection', '打開完整收集冊', 'LibraryBig', 'primary full')
      : btn('hint', '顯示提示', 'Lightbulb', 'light full')
  if (d) button = btn('shift', '改為移動末端原子', 'ArrowLeftRight', 'light full')
  if (done && s.lock) button = btn('saveWork', '儲存作答紀錄', 'Save', 'primary full')
  return `<div class="panelTop"><h2>${w.g.title}</h2>${shelf(w)}</div>
 <div class="progress" aria-hidden="true">${w.g.ids.map((_, i) => '<i class="' + (i < w.ids.length ? 'on' : '') + '"></i>').join('')}</div>
 <div class="boardBox ${r.row >= 6 ? 'long' : ''}">
 <div class="boardHead"><b>${d ? '移動雙鍵' : '簡明結構式'}</b>${r.family === 'e' ? smallbtn('shift', d ? '移原子' : '移雙鍵', 'ArrowLeftRight') : r.family === 'p' ? smallbtn('path', '找出最長碳鏈', 'Route') : smallbtn('scope', '收集範圍', 'Info')}</div>
 <div class="editBox"><canvas id="draw" aria-hidden="true"></canvas><div class="spots" role="group" aria-label="選擇原子或鍵"></div></div>
 <div class="guide"><span>${d ? '按綠圈內的鍵　·　保留一條雙鍵' : s.pick >= 0 ? '橙色代表已選取　·　按綠色位置改接' : '按末端原子，再按要連接的位置'}</span>${s.lock ? '' : smallbtn('atomLab', '原子對照', 'Atom')}</div>
 </div>
 ${infoBox(s, r)}
 <div class="builderAction">${button}</div>
 <div class="panelFoot">
 ${smallbtn('undo', '上一步', 'Undo2', w.steps.length ? '' : 'disabled')}
 ${s.pick >= 0 || d ? smallbtn('clear', '取消選取', 'X') : smallbtn('history', '改接紀錄', 'History', w.steps.length ? '' : 'disabled')}
 ${smallbtn('reset', '重新建立', 'RotateCcw')}</div>`
}
export function comparePanel(s) {
  const w = s.w,
    p = w.pair
  const pos = cases.findIndex((x) => x.a === w.spec.a && x.b === w.spec.b && !!x.flex === w.spec.flex)
  const number = pos === -1 ? '自選配對' : '第 ' + (pos + 1) + ' 組　/　' + cases.length
  const heading = `<div class="panelTop"><span class="kicker">分子辨認　·　${number}</span>${s.lock ? '' : smallbtn('library', '換一組', 'Shuffle')}</div>`
  if (!w.revealed)
    return (
      heading +
      `<div class="question">
  <h2>兩個模型有甚麼關係？</h2><p>分子式均為 ${p.a.r.f}。先觀察哪些原子互相連接，再比較它們的空間排列。</p></div>
  <div class="options" role="group" aria-label="判斷兩個模型的關係">${Object.entries(answers)
    .map(
      ([key, name]) =>
        '<button class="pick" data-act="guess" data-choice="' +
        key +
        '" ' +
        active(w.chosen === key) +
        '><b>' +
        name +
        '</b><small>' +
        terms[key] +
        '</small></button>',
    )
    .join('')}</div>
  ${reason(w)}
  <div class="cta">${btn('reveal', '揭曉及疊合', 'Blend', 'primary full', w.chosen ? '' : 'disabled')}</div>
  <div class="panelFoot">${smallbtn('hintPair', '查看判斷方法', 'Lightbulb') + smallbtn(s.lock ? 'help' : 'next', '' + (s.lock ? '使用方法' : '下一組'), s.lock ? 'CircleHelp' : 'ChevronRight')}</div>`
    )
  const proof = p.evidence
  return (
    heading +
    `<div class="verdict"><span class="score ${grade(w) ? 'good' : 'again'}">${grade(w) ? '判斷正確' : '你選了' + answers[w.chosen]}</span>
 <h2>${answers[p.kind]} <small>${terms[p.kind]}</small></h2>
 <div class="twins">${[p.a, p.b].map((entry, k) => '<div><i class="tag t' + k + '">' + letters[k] + '</i>' + esc(describeVariant(entry.r, entry.v)) + '</div>').join('')}</div></div>
 <div class="sliderBox"><div class="inline"><b>${p.flex ? '對齊並繞單鍵轉回' : '轉動及疊合'}</b>${smallbtn('replay', '重播', 'Play')}</div>
 <input id="align" type="range" aria-label="疊合進度" min="0" max="100" value="${Math.round(s.mix * 100)}"><div class="ticks"><span>分開</span><span>疊合</span></div></div>
 <div class="cue result"><b>${esc(proof[0])}</b><p>${esc(proof[1])}</p>${smallbtn('evidence', '逐步查看證據', 'ArrowUpRight')}</div>
 <div class="cta">${btn(s.lock ? 'saveWork' : 'next', s.lock ? '儲存作答紀錄' : '下一組', s.lock ? 'Save' : 'ArrowRight', 'primary full')}</div>
 <div class="panelFoot">${smallbtn('retry', '再預測一次', 'RotateCcw') + smallbtn('record', '作答圖卡', 'Image')}</div>`
  )
}
function phaseStrip(w, r) {
  const { min, max } = w.bath
  const where = (t) => Math.max(0, Math.min(100, (100 * (t - min)) / (max - min)))
  const tones = { ice: '#7cafee', wet: '#25ad9d', gas: '#eb9946', boil: '#ffd58a', melt: '#c8dcf8' }
  const limits = [min, max]
  for (const [k, m] of [
    [r.f, r.mf],
    [r.k, r.margin],
  ])
    if (k) {
      for (const sign of [-1, 1]) {
        const t = k - 273.15 + Math.max(m, 0.5) * sign
        if (t > min && t < max) limits.push(t)
      }
    }
  limits.sort((a, b) => a - b)
  const bands = limits.slice(1).map((end, j) => {
    const start = limits[j]
    return tones[phase(r, (end + start) / 2)] + ' ' + where(start) + '% ' + where(end) + '%'
  })
  return `<span class="heatScale" aria-hidden="true" style="--current:${where(w.temp)}%;background:linear-gradient(90deg,${bands.join(',')})"></span>`
}
export function bathRows(w) {
  return w.bath.rows
    .map(
      (
        q,
        i,
      ) => `<button class="tempRow" data-act="sample" data-index="${i}"><i class="tag t${i}">${letters[i]}</i>
 <span><b>${esc(q.name)}</b><small>正常沸點約 ${showT(q.bp)}</small></span><strong class="state ${phase(q, w.temp)}">${phaseName[phase(q, w.temp)]}</strong>${svg('ChevronRight', 14)}${phaseStrip(w, q)}</button>`,
    )
    .join('')
}
export function heatPanel(s) {
  const w = s.w,
    b = w.bath
  if (s.lock && !w.revealed) {
    const complete = b.rows.every((_, k) => w.guesses[k])
    const list = choicesFor(w)
    return `<div class="question"><span class="kicker">先預測物態　·　1 標準大氣壓</span><h2>${showT(w.temp)} 時呈甚麼物態？</h2><p>逐一預測物態，再核對沸點數據。</p></div>
   <div class="prediction">${b.rows.map((row, i) => `<label><i class="tag t${i}">${letters[i]}</i><b>${esc(row.name)}</b><select data-sample="${i}"><option value="">選擇物態</option>${list.map((v) => '<option value="' + v + '" ' + (w.guesses[i] === v ? 'selected' : '') + '>' + phaseName[v] + '</option>').join('')}</select></label>`).join('')}</div>
   ${reason(w)}
   <div class="cta">${btn('reveal', '核對物態', 'Thermometer', 'primary full', complete ? '' : 'disabled')}</div>`
  }
  return `<div class="panelTop"><h2>${s.lock ? '預測正確 ' + grade(w) + ' / ' + maxScore(w) + ' 款' : '比較物態'}</h2>${s.lock ? smallbtn('myGuesses', '查看答案', 'ListChecks') : smallbtn('library', '換一組', 'Shuffle')}</div>
 <div class="thermo"><div class="tempHeading"><output id="tempLabel" for="temp">${showT(w.temp)}</output>${smallbtn('baseline', s.lock ? '原題溫度' : '返回 25°C', 'RotateCcw')}</div>
 <input type="range" id="temp" aria-label="溫度，攝氏度" min="${b.min}" max="${b.max}" value="${w.temp}">
 <div class="ticks"><span>${showT(b.min)}</span><span>1 標準大氣壓</span><span>${showT(b.max)}</span></div>
 </div>
 <div class="samples">${bathRows(w)}</div>
 <div class="cue result heatCue"><b id="summary">${readout(b, w.temp)}</b><p>${esc(b.why)}</p></div>
 <div class="panelFoot">${smallbtn('data', '查數據', 'BookOpen') + smallbtn(s.lock ? 'saveWork' : 'quizNow', s.lock ? '儲存紀錄' : '讓同學預測', s.lock ? 'Save' : 'GraduationCap')}</div>`
}
export const content = (s) =>
  s.mode === 'build' ? builderPanel(s) : s.mode === 'compare' ? comparePanel(s) : heatPanel(s)
