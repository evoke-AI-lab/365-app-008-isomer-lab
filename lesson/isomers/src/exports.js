import { strToU8, zipSync } from 'fflate'
import { $, button as btn, esc, svg, sheet, download, say } from './ui.js'
import { items, describeVariant, stateKey } from './graph.js'
import { titleFor, lessonCode, encodeWork, traceLabels } from './lessons.js'
import { phase, phaseName, showT } from './thermal.js'
import { answers } from './compare.js'
import { letters } from './scenes.js'
import { presentSpec } from './teaching.js'
import { poster } from './figures.js'
import { pages } from './paper.js'
import { saveCSV } from './review.js'

const exportRow = (act, label, description, icon) =>
  `<button class="row" data-act="${act}"><i class="boxIcon">${svg(icon, 20)}</i><span>${esc(label)}<small>${esc(description)}</small></span>${svg('ChevronRight', 16)}</button>`
function outputs(s) {
  const w = s.w,
    mode = s.mode,
    quiz = s.lock && !w.revealed
  const shown = (mode !== 'compare' && (!quiz || mode === 'build')) || w.revealed
  const canSave = mode === 'build' || w.revealed
  const chosen = presentSpec(s)
  const paperLabel = titleFor(chosen) + '　·　' + lessonCode(chosen)
  const project = mode === 'build' ? '分子圖卡' : mode === 'heat' ? '物態圖卡' : '作答圖卡'
  const caption =
    mode === 'build'
      ? '三維模型、結構式和名稱'
      : mode === 'heat'
        ? '目前溫度、粒子示意圖及沸點'
        : '比較兩個模型和你的判斷'
  const current = mode === 'build' ? '改接紀錄' : mode === 'heat' ? '物性數據' : '比較結果'
  const chosenTemp =
    mode === 'heat' && s.lock && w.temp !== w.spec.temp
      ? '工作紙和作答紀錄保留原題溫度 ' +
        showT(w.spec.temp) +
        '，物態圖卡和物性數據則使用目前的 ' +
        showT(w.temp) +
        '。'
      : ''
  sheet(
    '匯出',
    `
 <h3>${esc(paperLabel)}</h3>
 <p class="note">${chosenTemp || '選擇列印，或在列印視窗中儲存為 PDF。'}</p>
 <div class="printOptions">${btn('student', '學生工作紙', 'Printer', 'light') + (s.lock ? '' : btn('key', '教師參考', '', 'light') + btn('both', '兩份一起列印', '', 'light'))}</div>
 <div class="list">
 ${canSave ? exportRow('saveWork', '儲存作答紀錄', 'JSON · ' + (mode === 'build' ? '交給教師或下次繼續使用' : '包括判斷和你填寫的理由'), 'FileJson') : ''}
 ${shown && !(quiz && mode === 'build') ? exportRow('graphic', project, caption + ' · PNG', 'Image') : ''}
 ${mode === 'build' ? exportRow('galleryCard', '收集圖卡', '已找到的 ' + w.ids.length + ' 款結構 · PNG', 'LibraryBig') : ''}
 ${exportRow('challengeCard', '題目圖卡', '只含題目和題號，適合派發給學生 · PNG', 'GraduationCap')}
 ${shown ? exportRow('csv', current, 'CSV · 用試算表開啟', 'FileSpreadsheet') : ''}
 ${shown && !quiz ? exportRow('models', '三維模型', 'XYZ 座標和 SMILES，供其他化學軟件使用 · ZIP', 'Boxes') : ''}
 </div>
 <p class="note">${canSave ? '提交作業前，請確保理由不包含個人資料。圖卡只顯示圖像、選項或數據，不會顯示理由。' : '完成判斷之後就可以儲存作答紀錄。'} 所有檔案均在本機製作。</p>`,
    { cls: 'outDialog' },
  )
}
function card(s, options = {}) {
  const name = options.all
    ? '收集圖卡'
    : options.challenge
      ? '題目圖卡'
      : s.mode === 'build'
        ? '分子圖卡'
        : s.mode === 'heat'
          ? '物態圖卡'
          : '作答圖卡'
  let source = s
  if (s.mode === 'heat' && !s.lock)
    source = { ...s, w: { ...s.w, spec: presentSpec(s), code: lessonCode(presentSpec(s)) } }
  const c = poster(source, options)
  const stub = name + '-' + source.w.code
  sheet(
    name,
    `<div class="poster"></div><p class="note">1080 × 1350　·　4:5　·　${options.challenge ? '題目不包含答案' : '不包括作答理由'}</p>`,
    {
      cls: 'cardPreview',
      foot: btn('png', '下載 PNG', 'Download', 'primary full'),
      bind(d) {
        c.setAttribute('role', 'img')
        c.setAttribute('aria-label', name + '　' + titleFor(source.w.spec))
        $('.poster', d).replaceChildren(c)
        const save = $('[data-act=png]', d)
        save.disabled = true
        c.toBlob((blob) => {
          if (blob) {
            save.onclick = () => download(stub + '.png', blob)
            save.disabled = false
          } else $('.note', d).textContent = '未能匯出圖片，請在瀏覽器中長按或截圖。'
        }, 'image/png')
      },
    },
  )
}
function csv(w) {
  if (w.g) {
    return [
      ['題號', '改接次序', '起點', '操作', '結果', '收集狀態'],
      [w.code, 0, items[w.spec.id].cn, '原圖', items[w.spec.id].cn, '起點'],
      ...traceLabels(w).map((r) => [w.code, r.index, r.from, r.change, r.to, r.result]),
    ]
  }
  if (w.pair) {
    return [
      ['題號', '分子式', '模型 A', '模型 B', '選擇', '正確關係', '解釋'],
      [
        w.code,
        w.pair.a.r.formula,
        ...[w.pair.a, w.pair.b].map((t) => describeVariant(t.r, t.v)),
        answers[w.chosen],
        answers[w.pair.kind],
        w.pair.evidence[1],
      ],
    ]
  }
  return [
    [
      '原題題號',
      '樣本',
      '名稱',
      '分子式',
      '壓力 (atm)',
      '現時溫度 (°C)',
      '現時估計物態',
      '正常沸點 (K)',
      '正常沸點約 (°C)',
      '近沸點範圍 ±°C',
      '本組範圍內熔點 (K)',
      'NIST 物性連結',
      '原題溫度 (°C)',
      '原題預測',
      '原題參考',
    ],
    ...w.bath.rows.map((q, i) => [
      w.code,
      letters[i],
      q.name,
      q.r.formula,
      1,
      w.temp,
      phaseName[phase(q, w.temp)],
      q.k,
      q.bp,
      Math.max(0.5, q.margin),
      q.f || '',
      q.url,
      w.spec.temp,
      phaseName[w.guesses[i]] || '',
      phaseName[phase(q, w.spec.temp)],
    ]),
  ]
}
function coordinates(w) {
  const list = w.g ? w.ids.map((id) => ({ r: items[id], v: 0 })) : w.bath ? w.bath.rows : [w.pair.a, w.pair.b]
  const manifest = ['sample\tname\tconfiguration\tmolecular_formula\tSMILES\tfile']
  const body = {}
  for (const [i, { r, v }] of list.entries()) {
    const suffix = stateKey(r, v)
    const name = String(i + 1).padStart(2, '0') + '-' + suffix + '.xyz'
    const model = r.v[v]
    const title = [r.en, model.tag, r.formula, 'DD365 RDKit MMFF94', 'angstroms'].filter(Boolean).join(' | ')
    const points = w.pair?.flex && i === 1 ? w.pair.rotB(120) : model.xyz.map((a) => a.map((t) => t / 1000))
    body[name] = strToU8(
      [
        r.full.length,
        title,
        ...points.map((xyz, j) => r.full[j] + '  ' + xyz.map((t) => t.toFixed(5)).join('  ')),
      ].join('\n') + '\n',
    )
    manifest.push([w.g ? i + 1 : letters[i], r.en, model.tag, r.formula, model.smiles, name].join('\t'))
  }
  body['index.tsv'] = strToU8(manifest.join('\n') + '\n')
  body['README.txt'] = strToU8(
    'DD365 同一個分子？ · ' +
      w.code +
      '\n計算模型，非量度座標。XYZ 採用 Å 並列出全部氫，不指定鍵級。請參照 index.tsv 所列 SMILES。立體構型未指定時，三維圖只表示其中一個構象。' +
      (w.pair?.flex ? 'B 為繞中央單鍵轉動 120 度後的示意構象。' : '') +
      '\nRDKit 2025.09.5, ETKDGv3, MMFF94.\n',
  )
  download('分子座標-' + w.code + '.zip', zipSync(body, { level: 6 }), 'application/zip')
}
export function exportsFor({ s }) {
  window.addEventListener('beforeprint', () => {
    if (!$('#paper').children.length) pages(presentSpec(s), 'student')
  })
  window.addEventListener('afterprint', () => $('#paper').replaceChildren())
  const close = (b) => b.closest('dialog')?.close()
  const print = (type) => (b) => {
    close(b)
    pages(presentSpec(s), s.lock ? 'student' : type)
    window.print()
  }
  return {
    outputs: () => outputs(s),
    student: print('student'),
    key: print('key'),
    both: print('both'),
    graphic: (b) => {
      close(b)
      card(s)
    },
    record: (b) => {
      close(b)
      card(s, { all: s.mode === 'build' })
    },
    challengeCard: (b) => {
      close(b)
      card(s, { challenge: true })
    },
    galleryCard: (b) => {
      close(b)
      card(s, { all: true })
    },
    csv: (b) => {
      close(b)
      saveCSV('化學數據-' + s.w.code, csv(s.w))
    },
    models: (b) => {
      close(b)
      coordinates(s.w)
    },
    saveWork: (b) => {
      if (!s.w.g && !s.w.revealed) return
      close(b)
      download('作答-' + s.w.code + '-' + s.w.id.slice(0, 6) + '.json', encodeWork(s.w), 'application/json')
      say('紀錄已備妥。可以交給教師，或在「課堂挑戰」中繼續作答。', 4900)
    },
  }
}
