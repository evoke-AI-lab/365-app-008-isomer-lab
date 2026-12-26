import { $, $$, svg, esc, button as btn, sheet, download } from './ui.js'
import { items } from './graph.js'
import { consolidate, grade, maxScore, traceLabels, titleFor, readWork } from './lessons.js'
import { phase, phaseName, showT } from './thermal.js'
import { answers } from './compare.js'
import { letters } from './scenes.js'
import { trace, miniatures } from './library.js'

export const csvData = (lines) =>
  '\ufeff' +
  lines.map((row) => row.map((x) => '"' + String(x).replaceAll('"', '""') + '"').join(',')).join('\r\n') +
  '\r\n'
export const saveCSV = (name, lines) => download(name + '.csv', csvData(lines), 'text/csv;charset=utf-8')
export async function parseBatch(files) {
  if (!files.length || files.length > 150) throw Error('每次請選擇 1 至 150 份作答紀錄。')
  const valid = []
  let bad = 0
  for (const file of files) {
    try {
      if (file.size > 48000) throw Error()
      valid.push(readWork(await file.text()))
    } catch {
      bad++
    }
  }
  if (!valid.length) throw Error('找不到有效的作答紀錄。請選擇按「儲存作答紀錄」下載的 JSON 檔案，每份上限為 48 KB。')
  return { valid, bad }
}
function tally(list, fn) {
  return list.reduce((n, w) => n + Number(fn(w)), 0)
}
export function distribution(rows) {
  const w = rows[0],
    mode = w.spec.mode
  if (mode === 'build') {
    return w.g.ids
      .filter((id) => id !== w.spec.id)
      .map((key) => ({
        key,
        text: items[key].cn,
        count: tally(rows, (w) => !w.ids.includes(key)),
        hint: items[key].en,
      }))
      .sort((a, b) => b.count - a.count)
  }
  if (mode === 'compare') {
    return Object.keys(answers)
      .map((key) => ({
        key,
        text: answers[key],
        count: tally(rows, (w) => w.chosen === key),
        right: key === w.pair.kind,
        hint: key === w.pair.kind ? '正確判斷' : '',
      }))
      .sort((a, b) => b.count - a.count)
  }
  return w.bath.rows
    .map((q, i) => {
      const correct = phase(q, w.spec.temp)
      const errors = Object.keys(phaseName)
        .filter((v) => v !== correct)
        .map((v) => [phaseName[v], tally(rows, (w) => w.guesses[i] === v)])
        .filter(([, n]) => n > 0)
      return {
        key: q.key,
        text: letters[i] + '　' + q.name,
        count: tally(rows, (w) => w.guesses[i] !== correct),
        hint:
          '正確答案是' +
          phaseName[correct] +
          (errors.length ? ' · ' + errors.map(([v, n]) => n + ' 份預測為' + v).join('，') : ''),
      }
    })
    .sort((a, b) => b.count - a.count)
}
function commentary(rows, dist) {
  const w = rows[0],
    m = w.spec.mode
  const full = tally(rows, (z) => grade(z) === maxScore(z)),
    n = rows.length
  if (full === n)
    return m === 'build'
      ? '全部集齊。選一份包含重複步驟的紀錄，請學生解釋如何證明兩者屬於同一種結構。'
      : '全部判斷正確。請學生指出用作證據的結構特徵。'
  if (m === 'build') return '最多人未能建立的結構是' + dist[0].text + '。可先從最長碳鏈入手，請學生找出遺漏的接法。'
  if (m === 'heat')
    return '先討論 ' + dist[0].text + '。請同學將 ' + showT(w.spec.temp) + ' 與熔點和沸點比較。'
  return '最常見的錯誤判斷是「' + dist.find((n) => !n.right).text + '」。' + w.pair.evidence[1]
}
function movementRows(w, i) {
  return traceLabels(w)
    .map(
      (z) =>
        '<button class="row" data-which="' +
        i +
        '" data-move="' +
        (z.index - 1) +
        '"><span>' +
        z.index +
        '　' +
        esc(z.to) +
        ' <small>' +
        esc(z.change) +
        ' · ' +
        z.result +
        '</small></span>' +
        svg('ChevronRight', 16) +
        '</button>',
    )
    .join('')
}
function details(w, i) {
  const mode = w.spec.mode
  const lead =
    mode === 'build'
      ? '有 ' + w.repeat + ' 步重複，共改接 ' + w.steps.length + ' 次。'
      : mode === 'compare'
        ? '選了「' + answers[w.chosen] + '」。'
        : '預測為 ' + w.guesses.map((v, j) => letters[j] + ' ' + phaseName[v]).join('、') + '。'
  return `<details class="entry"><summary>紀錄 ${i + 1}　·　${grade(w)} / ${maxScore(w)}　${esc(lead)}</summary>${w.reason ? '<p class="comment">' + esc(w.reason) + '</p>' : ''}
 ${w.steps.length ? '<div class="list"></div>' : ''}
 </details>`
}
export function review(batch) {
  const { valid, bad } = batch
  const group = new Map(valid.map((w) => [w.code, w.spec]))
  const options = [...group]
    .map(([id, v]) => '<option value="' + id + '">' + id + '　' + titleFor(v) + '</option>')
    .join('')
  sheet(
    '全班作答概覽',
    `<div class="bar"><label class="field">題號<select id="reviewCode">${options}</select></label>${btn('reviewCsv', '下載統計', 'FileSpreadsheet', 'light')}</div>
 <div id="reviewContent"></div>`,
    {
      cls: 'wide',
      bind(d) {
        const input = $('#reviewCode', d),
          out = $('#reviewContent', d)
        function render() {
          const code = input.value
          const { rows, other, repeat } = consolidate(valid, code)
          const n = rows.length,
            mode = rows[0].spec.mode
          const dist = distribution(rows)
          const label = { build: '未建立這種結構的份數', compare: '各選項的份數', heat: '判斷錯誤的份數' }[mode]
          const complete = { build: '集齊', compare: '答對', heat: '全對' }[mode]
          const okay = tally(rows, (w) => grade(w) === maxScore(w))
          const repeated = tally(rows, (w) => w.repeat > 0)
          const results = dist
            .map(
              (z) => `<div class="statLine">
         ${mode === 'build' ? '<canvas class="micro" aria-hidden="true" data-mol="' + z.key + '"></canvas>' : ''}
         <div><b>${esc(z.text)}</b> ${z.hint ? '<small>' + esc(z.hint) + '</small>' : ''}
         <div class="barTrack"><i style="width:${(z.count * 100) / n}%" class="${z.right ? 'correct' : ''}"></i></div></div><strong>${z.count} / ${n}</strong></div>`,
            )
            .join('')
          out.innerHTML = `<div class="gridStats"><div><strong>${n}</strong>份作答</div><div><strong>${okay}</strong>份${complete}</div>${mode === 'build' ? '<div><strong>' + repeated + '</strong>份有重複步驟</div>' : ''}</div>
       <p class="comment">${esc(commentary(rows, dist))}</p>
       <h3>${label}</h3><div class="stats">${results}</div>
       <p class="note">另外有 ${other} 份屬於其他題號，${bad} 份無效。同一作答編號已合併 ${repeat} 份，優先保留步數最多的一份。步數相同時，保留最後讀入的一份。每次重新開始均會產生新編號，份數未必等於人數。</p>
       <h3>逐份檢視</h3><p class="note">展開前請留意，學生填寫的理由可能包含個人資料。${mode === 'build' ? '按其中一步可重播改接過程。' : ''}</p>
       <div class="entries">${rows.map(details).join('')}</div>`
          miniatures(out)
          // Defer a potentially long trail until the teacher opens one record.
          $$('.entry', out).forEach((entry, i) => {
            const box = $('.list', entry)
            if (box)
              entry.ontoggle = () => {
                box.innerHTML = entry.open ? movementRows(rows[i], i) : ''
              }
          })
          out.onclick = (e) => {
            const b = e.target.closest('button[data-move]')
            if (!b) return
            const step = +b.dataset.move,
              w = rows[+b.dataset.which]
            trace(w, w.steps[step], true)
          }
          $('[data-act=reviewCsv]', d).onclick = () =>
            saveCSV('全班統計-' + code, [
              ['題號', '作答份數', complete + '份數', '已合併重複檔', '無效檔', '項目', label, '備註'],
              ...dist.map((z) => [code, n, okay, repeat, bad, z.text, z.count, z.hint]),
            ])
        }
        render()
        input.onchange = render
      },
    },
  )
}
