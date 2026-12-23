import { $, $$, esc } from './ui.js'
import { session, choicesFor } from './lessons.js'
import { items, reach, editLabel } from './graph.js'
import { answers } from './compare.js'
import { phase, phaseName, showT } from './thermal.js'
import { letters } from './scenes.js'
import { figure } from './figures.js'
import { diagram } from './diagram.js'
import { can } from './render.js'

// Every printed page is based on a new instance of the task. A completed
// student session can never put its answers, comments or file ID on paper.
const heading = (n, label) => `<h3><i>${n}</i>${label}</h3>`
const ruled = (n) => '<div class="ruled">' + '<div></div>'.repeat(n) + '</div>'
const callout = (name, text) => `<div class="callout"><b>${name}</b>${text}</div>`
const illustration = (kind = '') => '<div class="illustration ' + kind + '"></div>'
const theme = (w) =>
  w.g ? w.g.f + '　結構異構體' : w.pair ? w.pair.a.r.f + '　比較兩個模型' : w.bath.f + '　估計物態'

const grid = (rows, heads) =>
  '<table><thead><tr>' +
  heads.map((k) => '<th>' + k + '</th>').join('') +
  '</tr></thead><tbody>' +
  rows.join('') +
  '</tbody></table>'
const recs = {
  p: [
    '按最長連續碳鏈的長度分類，再在同一類內比較分支位置。',
    '選一款有分支的結構，標出最長連續碳鏈。另一端開始數會否多一款？解釋。',
    '長鏈可以轉彎。由相反方向編號，所有相鄰原子及鍵級不變，仍屬同一結構。',
  ],
  o: [
    '先區分氧接上一個碳原子或兩個碳原子，再移動羥基或改變氧兩邊的碳鏈。',
    '圈出一個醇的羥基，再選一個醚。兩者的氧各直接連接甚麼原子？',
    '醇的氧連接一個氫原子及一個碳原子。醚的氧連接兩個碳原子，沒有 O–H 鍵。',
  ],
  d: [
    '先列出鏈端的醛基，再考慮羰基在鏈內、兩旁均接碳的結構。',
    '選一個醛和一個酮，標出羰基。兩個羰基碳所連接的原子有甚麼分別？',
    '醛的羰基碳直接連接氫，酮的羰基碳直接連接兩個碳原子。兩者都含 C=O。',
  ],
  a: [
    '保留 C(=O)–O 骨架。先畫羧酸，再分配酯中單鍵氧兩邊的碳。',
    '選一個羧酸及一個酯，標出兩個氧。如何從單鍵氧的連接分辨兩者？',
    '羧酸的單鍵氧直接連接氫。酯的單鍵氧直接連接另一個碳原子。',
  ],
  e: [
    '先按碳骨架分組，再移動雙鍵。由兩端數，排除對稱位置。',
    '選一款有順反異構的結構。雙鍵兩端的碳各連着甚麼基團？為何只計一次？',
    '丁-2-烯或戊-2-烯的兩個烯碳原子各連接氫及另一個基團。順反兩式的連接及鍵級一樣，故只算一款結構。',
  ],
  l: [
    '先列出碳骨架，再找出不等效的氫取代位置。',
    '挑一個碳骨架。把氯移至另一個等效位置，畫出兩種畫法，說明為何重複。',
    '碳鏈兩端或其他對稱位置可能等效。若能逐一配對各原子並保留所有鍵，兩圖就是同一結構。',
  ],
}
const extra = {
  p5: '戊烷、2-甲基丁烷、2,2-二甲基丙烷的最長碳鏈分別有 5、4、3 個碳原子。每種長度各得一款。將起點的 4 號碳改接至 2 號，最長碳鏈會由 4 個碳原子縮至 3 個。',
  p6: '按最長碳鏈分成 6、5、4 個碳原子三組，分別有 1、2、2 款。把「4-甲基戊烷」反向編號即為 2-甲基戊烷。比較兩款二甲基丁烷時要看兩個分支是否接在同一個碳原子。',
  p4: '最長連續碳鏈分別是 4 個和 3 個碳原子。騰出末端碳，改接往另一個內部碳，便會得到有一個分叉的 2-甲基丙烷。',
  o2: '乙醇有 O–H 鍵，分子之間可形成氫鍵。甲氧基甲烷的氧夾在兩個甲基之間。可接續 H03H 比較沸點。',
  e4: '丁-1-烯和丁-2-烯的雙鍵位置不同。改變碳骨架還可得到 2-甲基丙烯。丁-2-烯的兩種幾何排列可另用 M04D 比較。',
}
const range = {
  p: '開鏈飽和碳氫化合物',
  e: '只有一條碳碳雙鍵的開鏈烯烴',
  o: '開鏈飽和一元醇或醚',
  a: '開鏈飽和一元羧酸或酯',
  l: '開鏈飽和一氯代烷',
  d: '開鏈飽和一元醛或酮',
}
function indexGrid(ids, key, columns) {
  return `<div class="rects" style="--cols:${columns}">${ids.map((id, i) => `<div class="rect"><i>${i + 1}</i>${key ? '<div data-sketch="' + id + '"></div><b>' + esc(items[id].cn) + '</b><small>' + esc(items[id].en) + '</small>' : ''}</div>`).join('')}</div>`
}
function build(w, key) {
  const r = items[w.spec.id],
    g = w.g,
    n = g.ids.length,
    big = n > 6,
    dense = n > 9
  const [plan, question, response] = recs[r.family]
  const cols = n <= 2 ? 2 : n === 3 ? 3 : n === 4 ? 2 : 3
  const ids = [w.spec.id, ...g.ids.filter((i) => i !== w.spec.id)]
  const prefix = '只計' + range[r.family] + '。同一接法只計一次，立體排列不另計。'
  const code = w.code
  const isIntro = code === 'B01S'
  const isNext = code === 'B02T'
  const probe = isIntro
    ? '把圖中的 4 號碳由 3 號改接到 1 號，和改接到 2 號比較。哪一次只重畫了原本的結構？請用最長碳鏈解釋。'
    : isNext
      ? '有人另列「4-甲基戊烷」。它和哪一款重複？按最長連續碳鏈的長度分組，解釋為何沒有遺漏。'
      : question
  const counts = [...new Set(g.list.map((r) => r.kind))]
    .map((t) => t + ' ' + g.list.filter((r) => r.kind === t).length + ' 款')
    .join('、')
  const task = isIntro
    ? '分兩次由原圖出發。系統會按正常價數補氫。嘗試把原圖畫成不同方向，核對有沒有重複。'
    : '從起點開始列出完整的一組。請在圖中標出分支或官能基，嘗試按相同規律分類。'
  const scope = `<p class="intro">${prefix}</p>`
  if (key) {
    const target = ids.at(-1)
    let origin = r
    const path = reach(r, [target]).map((move) => {
      const text = editLabel(origin, move).replace('將 ', '把 ').replace(' 接到 ', '改接至 ')
      origin = items[move.dest]
      return text + '，得到' + origin.cn
    })
    const demo =
      heading('4', '示範路徑') +
      '<p>由 ' +
      esc(r.cn) +
      ' 起步。' +
      esc(path.join('。')) +
      '。每步均以畫面更新後的編號為準。</p>'
    const why = isIntro
      ? '接到 1 號後最長碳鏈仍為 4 個碳原子，碳在分支點向外的三段長度仍是 2、1、1。接到 2 號後，中心碳直接連接 4 個碳原子。分子式及碳的價數都不變。'
      : response
    return (
      scope +
      (!big
        ? illustration('buildFigure') +
          '<p class="cf">起點　' +
          esc(r.cn) +
          '　·　圖中編號方便對照實際操作。</p>'
        : '') +
      heading('1', '核對收集冊　·　' + counts) +
      indexGrid(ids, true, cols) +
      heading('2', '如何有系統地找齊？') +
      '<p>' +
      plan +
      ' ' +
      (extra[g.key] || '逐一核對分子式和價數，旋轉圖紙後再尋找等效位置。') +
      '</p>' +
      (dense ? '<p>' + why + '</p>' : heading('3', '解釋重點') + '<p>' + why + '</p>') +
      (!big && n <= 3 ? demo : '') +
      callout(
        '追問',
        big
          ? '抽出兩個容易混淆的結構，讓學生指出哪條鍵無法逐一配對。'
          : '要求學生畫出兩個方向相反的結構式，逐一配對非氫原子。只改變原子編號，會改變鍵級或鄰接關係嗎？',
      )
    )
  }
  const start = big
    ? '<p class="start">起點為 ' + esc(r.cn) + '。' + plan + '</p>'
    : illustration('buildFigure') +
      '<p class="cf">起點　' +
      esc(r.cn) +
      ' · ' +
      r.en +
      '　　圖中編號只用於對照原子，並非命名位號。</p>'
  return (
    scope +
    start +
    heading('1', '包括起點，共 ' + n + ' 款結構') +
    (!dense ? '<p>' + task + '</p>' : '') +
    indexGrid(ids, false, cols) +
    heading('2', '提出證據') +
    '<p>' +
    probe +
    '</p>' +
    ruled(dense ? 2 : 3) +
    (isIntro
      ? heading('3', '分子式以外') +
        '<p>改接到 2 號後，原子的連接變了。寫出兩項依然不變的特徵。</p>' +
        ruled(2)
      : '') +
    (!big ? callout('自查', '在這些模型中，每個原子所連接的鍵級總和，碳為 4，氧為 2，氯和氫各為 1。改接只代表重畫模型。') : '')
  )
}
function compare(w, key) {
  const p = w.pair,
    proof = p.evidence
  const hint = '比較相鄰原子和鍵級，再看相對位置。粗楔較闊的一端朝前，虛楔較闊的一端朝後。'
  const i = key ? illustration('compareFigure checked') : illustration('compareFigure')
  const note = '<p class="cf">兩幅三維模型使用相同比例。平面圖輔助判斷連接及立體排列，角度經過簡化。</p>'
  if (!key)
    return (
      '<p class="intro">' +
      hint +
      '</p>' +
      i +
      note +
      heading('1', 'A 和 B 是甚麼關係？') +
      '<div class="answers">' +
      Object.values(answers)
        .map((name) => '<span><i></i>' + name + '</span>')
        .join('') +
      '</div>' +
      heading('2', '指出圖中兩項證據') +
      '<p>先在簡明結構式上圈出可配對的位置，再說明有沒有不同的連接、鍵級或立體排列。</p>' +
      ruled(3) +
      heading('3', '驗證你的判斷') +
      '<p>若只旋轉整個分子，兩個模型能否完全重合？看過疊合示範後，說明你會保留還是修正判斷。</p>' +
      ruled(3)
    )
  const variants = [p.a, p.b].map(({ r, v }, k) => {
    const tag = r.v[v].tag
    return letters[k] + '　' + (tag ? '(' + tag + ')-' : '') + r.en
  })
  const misconception = {
    same: p.flex
      ? '「疊不上就是異構體。」先固定中間兩個碳原子，觀察單鍵旋轉前後的相鄰原子。'
      : '「方向相反，所以是不同分子。」讓學生替 A 編號，再把編號逐一配到 B。',
    structure: '「分子式一樣就是同一物質。」請學生解釋，分子式是否足夠記錄鍵級和每對相鄰原子。',
    cis: '「把紙轉過去就可以疊合。」旋轉整幅圖時，兩個氫在雙鍵的同側或異側關係不變。',
    mirror:
      '「把圖反過來就可以。」翻轉紙張會改變觀察方向，楔形鍵也要重新判讀。鏡面反射與旋轉是兩種不同操作。',
  }
  const question = {
    same: p.flex
      ? '如果只把整個模型平移或轉動，為何未必疊得上？把兩端對齊再扭回中間單鍵，哪個部分在移動？'
      : '把一端朝向觀眾，再把另一端轉向觀眾。哪一項有變，哪一項不變？',
    mirror: '在手性中心依次指出四個不同基團。保持兩個方向不動，要把另外兩個對調，單靠旋轉能做到嗎？',
    cis: '若一端接兩個相同基團，還能否用這種方法區分順反結構？請畫一個反例。',
    structure: '讓學生用筆追蹤相鄰原子。即使改用另一端作起點，哪一項差異仍然存在？',
  }
  return (
    '<p class="intro">' +
    hint +
    '</p>' +
    i +
    '<p class="cf">' +
    esc(variants.join('　　　 ')) +
    '</p>' +
    heading('1', '判斷　·　' + answers[p.kind]) +
    '<p>' +
    esc(proof[1]) +
    '</p>' +
    heading('2', proof[0]) +
    '<p>' +
    esc(proof[2]) +
    '</p>' +
    heading('3', '如何檢查證據？') +
    '<p>先核對連接，再檢查構型。' +
    (p.kind === 'same' ? '示範中兩個模型最後可以重合。' : '單靠平移和旋轉，無法使這兩個模型完全重合。') +
    '兩個任意構象未能立即疊合，並不足以證明它們是異構體。</p>' +
    heading('4', '常見誤解') +
    '<p>' +
    misconception[p.kind] +
    '</p>' +
    callout('追問', question[p.kind])
  )
}
function heat(w, key) {
  const b = w.bath,
    temp = w.spec.temp
  const scale = '純物質，壓力為 1 標準大氣壓。若溫度落在資料所列近相變範圍，填寫「近沸點」或「近熔點」。'
  const guide =
    '先按分子結構作預測，然後用表內數據核對。可選' +
    choicesFor(w)
      .map((v) => '「' + phaseName[v] + '」')
      .join('、') +
    '。'
  const first = key ? '按熔點及正常沸點核對' : showT(temp) + ' 時的物態'
  const rows = b.rows.map((q, i) => {
    const mp = q.mp === null ? '低於 ' + showT(b.min) : showT(q.mp) + ' ± ' + q.mf + '°C'
    const bp = showT(q.bp) + ' ± ' + Math.max(0.5, q.margin) + '°C'
    return (
      '<tr><th>' +
      letters[i] +
      '　' +
      q.name +
      '</th><td>' +
      mp +
      '</td><td>' +
      bp +
      '</td><td>' +
      (key ? phaseName[phase(q, temp)] : '') +
      '</td></tr>'
    )
  })
  const nears = '表中 ± 表示本活動界定的近相變範圍。各數值經換算及約整，以未經約整的 K 數值判斷。'
  const shared =
    '<p class="intro">' +
    scale +
    '</p>' +
    illustration('heatFigure') +
    heading('1', first) +
    (key ? '' : '<p>' + guide + '</p>') +
    grid(rows, ['樣本', '熔點', '正常沸點', showT(temp) + ' 的物態']) +
    '<p class="cf">' +
    nears +
    '</p>'
  const next =
    b.key === 'p5' && temp !== -30 ? -30 : b.key === 'a2' && temp !== 5 ? 5 : temp === b.min ? b.max : b.min
  const question = '把溫度改為 ' + showT(next) + '，每個樣本的物態會怎樣？請引用表內數據。'
  if (!key)
    return (
      shared +
      heading('2', '改變溫度') +
      '<p>' +
      question +
      '</p>' +
      ruled(2) +
      heading('3', '回到分子結構') +
      '<p>選出正常沸點相差最大的兩款。它們有甚麼結構差異？這組數據能否單憑分子式預測沸點？</p>' +
      ruled(3)
    )
  const test = b.rows.map((r, i) => letters[i] + ' ' + phaseName[phase(r, next)]).join('　 /　 ')
  const ordered = [...b.rows].sort((a, b) => a.bp - b.bp)
  const lo = ordered[0],
    hi = ordered.at(-1)
  return (
    shared +
    heading('2', '改至 ' + showT(next) + '　·　' + test) +
    '<p>' +
    question +
    ' 低於熔點時為固態，熔點與沸點之間為液態，高於沸點為氣態。判斷相變點附近時，先看標示範圍。</p>' +
    heading('3', lo.name + ' 和 ' + hi.name) +
    '<p>正常沸點相差約 ' +
    Math.round(10 * (hi.k - lo.k)) / 10 +
    '°C。分子式相同，仍需比較結構、分子間作用及實測數據。</p><p>' +
    b.why +
    '</p>' +
    callout('追問', '哪個比較支持你的解釋？分子間作用與分子內的共價鍵有甚麼分別？')
  )
}
function page(w, key) {
  const role = key ? '教師參考' : '學生工作紙'
  const main = w.g ? build(w, key) : w.pair ? compare(w, key) : heat(w, key)
  const el = document.createElement('article')
  const n = w.g?.ids.length || 0
  el.className = 'page ' + (key ? 'key' : 'student') + (n > 9 ? ' dense' : '') + (n > 13 ? ' extra' : '')
  el.innerHTML = `<header><span>DD365　 /　香港化學　　同一個分子？</span><b>${role}　·　${w.code}</b></header>
 <div class="titleline"><h2>${theme(w)}</h2>${key ? '<span>教學建議</span>' : '<span>班別 ______　姓名 ______________</span>'}</div>
 <section>${main}</section>
 <footer><span>${w.bath ? '物性資料取自 NIST Chemistry WebBook。' : '分子模型以 RDKit 計算。'}　打開「課堂挑戰」，輸入 ${w.code}。　DD365 自編教材</span></footer>`
  const img = $('.illustration', el)
  if (img) img.append(figure(w, 1560, w.g ? 369 : w.pair ? 646 : 508, { light: true, reveal: key }))
  for (const holder of $$('[data-sketch]', el)) {
    const c = can(610, n > 9 ? 174 : n > 4 ? 284 : 324)
    diagram(
      c.getContext('2d'),
      items[holder.dataset.sketch],
      { x: 4, y: 4, w: c.width - 8, h: c.height - 8 },
      { max: 166 },
    )
    holder.append(c)
  }
  return el
}
export function pages(spec, choice) {
  const w = session(spec)
  const root = $('#paper')
  const docs = []
  if (choice !== 'key') docs.push(page(w, false))
  if (choice !== 'student') docs.push(page(w, true))
  root.replaceChildren(...docs)
}
