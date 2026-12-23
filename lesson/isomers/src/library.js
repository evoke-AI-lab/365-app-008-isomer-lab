import { $, $$, button as btn, esc, svg, sheet } from './ui.js'
import {
  items,
  collection,
  groups,
  describeVariant,
  byMove,
  mapAtoms,
  editLabel,
  bilingualKind,
  stateKey,
} from './graph.js'
import { baths, showT, phase, phaseName } from './thermal.js'
import { answers, cases } from './compare.js'
import { buildSpec, pairSpec, heatSpec, starter, primary, traceLabels } from './lessons.js'
import { drawMini, reindex } from './diagram.js'
import { letters } from './scenes.js'
const more = () => svg('ChevronRight', 17)
const mini = (id, k = 0) =>
  `<canvas class="micro" aria-hidden="true" data-mol="${id}" data-v="${k}"></canvas>`
export function miniatures(d) {
  for (const c of $$('canvas[data-mol]', d)) {
    const r = items[c.dataset.mol]
    drawMini(c, r, { max: 74, stereo: c.hasAttribute('data-stereo'), variant: +c.dataset.v || 0 })
  }
}
export function groupLabel(r) {
  return groups[r.group].title + '　·　' + r.f
}
function pairSelect(s, go) {
  let group = s.w.pair.a.r.group
  sheet(
    '自選兩個模型',
    `<label class="field">分子式及範圍<select id="pairGroup">${primary.map((k) => '<option value="' + k + '" ' + (k === group ? 'selected' : '') + '>' + groups[k].f + '　' + groups[k].title + '</option>').join('')}</select></label>
 <div class="pairSelect"></div><p class="note">兩側可選同一個模型。開始後，模型會轉換視角並隱藏名稱。選用帶有 R、S 或順反標記的項目，可比較立體排列。</p>`,
    {
      foot: btn('goPair', '開始比較', 'Blend', 'primary full'),
      bind(d) {
        function update(restore = false) {
          const g = groups[group]
          const samples = g.list.flatMap((r) => r.v.map((v, k) => [stateKey(r, k), describeVariant(r, k)]))
          const values = restore ? [s.w.spec.a, s.w.spec.b] : [samples[0][0], samples[1][0]]
          $('.pairSelect', d).innerHTML = values
            .map(
              (value, k) =>
                `<label class="field">模型 ${letters[k]}<select id="p${k}">${samples.map(([id, name]) => '<option value="' + id + '" ' + (id === value ? 'selected' : '') + '>' + esc(name) + '</option>').join('')}</select></label>`,
            )
            .join('')
        }
        update(true)
        $('#pairGroup', d).onchange = (e) => {
          group = e.target.value
          update()
        }
        $('[data-act=goPair]', d).onclick = () => {
          const spec = pairSpec({ a: $('#p0', d).value, b: $('#p1', d).value })
          d.close()
          go(spec, { restart: true })
        }
      },
    },
  )
}
function library(s) {
  if (s.mode === 'compare') {
    sheet(
      '選一組分子',
      `<p class="note">先判斷，再用三維模型逐步疊合。也可自選分子式相同的兩個模型。</p>
 <div class="tiles pairs">${cases.map((q, i) => `<button class="tile" data-act="pair" data-k="${i}"><b>${String(i + 1).padStart(2, '0')}　${items[q.a.slice(0, 3)].f}</b><span>${q.title}</span></button>`).join('')}</div>`,
      { cls: 'wide', foot: btn('pairSelect', '自選 A 和 B', 'Shuffle', 'primary') },
    )
    return
  }
  if (s.mode === 'heat') {
    sheet(
      '選擇沸點實驗',
      `<p class="note">每組純物質的分子式相同。比較它們在 1 標準大氣壓下的物態。</p><div class="list">${primary
        .filter((id) => baths[id])
        .map((id) => {
          const g = baths[id]
          return `<button class="row" data-act="setBath" data-key="${id}"><b class="bigFormula">${g.f}</b><span>${g.title}<small>${g.question}</small></span>${more()}</button>`
        })
        .join('')}</div>`,
    )
    return
  }
  const body = `<div class="search">${svg('Search')}<input id="query" type="search" placeholder="搜尋分子式、中文或英文名稱" aria-label="搜尋分子庫" autocomplete="off"></div>
 <div id="results"></div>`
  sheet('分子庫', body, {
    cls: 'wide',
    bind: (d) => {
      const q = $('#query', d),
        box = $('#results', d)
      const paint = () => {
        const v = q.value
          .trim()
          .toLowerCase()
          .replace(/[₀-₉]/g, (n) => '₀₁₂₃₄₅₆₇₈₉'.indexOf(n))
          .replace(/\s/g, '')
        if (!v) {
          box.innerHTML =
            '<p class="note">21 組開鏈化合物，共 121 款結構。選一組開始，或搜尋指定分子。</p><div class="tiles">' +
            primary
              .map((k) => {
                const g = groups[k],
                  r = items[starter(k)]
                return `<button class="tile" data-act="buildGroup" data-key="${k}">${mini(r.id)}<b>${g.f}</b><span>${g.title} · ${g.ids.length} 款</span></button>`
              })
              .join('') +
            '</div>'
        } else {
          const clean = (x) => x.toLowerCase().replace(/\s/g, '')
          const extra = {
            p5c: 'neopentane新戊烷',
            p5b: 'isopentane異戊烷',
            p4b: 'isobutane異丁烷',
            o2b: 'dimethyl ether二甲醚',
            d3b: 'acetone',
            a2a: 'acetic acid醋酸',
            a4d: 'ethyl acetate',
            o3b: '異丙醇isopropanol',
            o4g: '二乙醚diethyl ether',
          }
          const hits = collection.filter((r) =>
            [r.cn, r.en, r.formula, r.kind, bilingualKind[r.kind], extra[r.id] || ''].some((str) =>
              clean(str).includes(v),
            ),
          )
          box.innerHTML = hits.length
            ? `<p class="note">找到 ${hits.length} 款。選一款作為起點。</p><div class="list">${hits.map((r) => `<button class="row" data-act="setMol" data-key="${r.id}">${mini(r.id)}<span>${esc(r.cn)} · ${r.f}<small>${esc(r.en)}　${r.kind}</small></span>${more()}</button>`).join('')}</div>`
            : '<p class="note">找不到相符結果。試試 C6H14、丁醇、pentane 或只輸入「醇」。</p>'
        }
        miniatures(box)
      }
      paint()
      q.oninput = paint
      q.onkeydown = (e) => {
        if (e.key === 'Enter' && !e.isComposing && q.value.trim()) $('button', box)?.click()
      }
      if (!matchMedia('(pointer:coarse)').matches) q.focus()
    },
    foot: btn('data', '資料和命名', 'Info', 'text') + btn('dismiss', '返回', '', 'light'),
  })
}
export function collected(w) {
  const missing = w.g.ids.length - w.ids.length
  return `<p class="note">${missing ? '尚欠 ' + missing + ' 款。可選取已收集的結構再改接，無須從頭開始。' : '已集齊 ' + w.ids.length + ' 款！比較碳鏈和官能基的位置，選一款繼續探索。'} 本組${w.g.scope}</p><div class="tiles collection">${w.ids
    .map((id, i) => {
      const r = items[id]
      return `<button class="tile" data-act="recall" data-key="${id}" aria-pressed="${id === w.cursor}">${mini(id)}<b>${i + 1}　${esc(r.cn)}</b><span>${esc(r.en)}</span></button>`
    })
    .join(
      '',
    )}${Array.from({ length: missing }, (_, i) => `<div class="tile lost">${svg('Lock', 23)}<span>第 ${i + w.ids.length + 1} 款</span></div>`).join('')}</div>`
}
export function openCollection(s) {
  const w = s.w
  sheet(
    w.g.f + '　收集冊　' + w.ids.length + ' / ' + w.g.ids.length,
    collected(w) +
      (s.lock
        ? '<label class="reason reflection">寫給老師　·　你怎樣判斷兩種接法是否重複？<textarea id="thought" maxlength="180" placeholder="選填，請省略個人資料。">' +
          esc(w.reason) +
          '</textarea></label>'
        : ''),
    {
      cls: 'wide',
      bind: (d) => {
        miniatures(d)
        const q = $('#thought', d)
        if (q)
          q.oninput = () => {
            w.reason = q.value
          }
      },
      foot: btn('record', '收集圖卡', 'Image', 'light') + btn('saveWork', '儲存紀錄', 'Save', 'primary'),
    },
  )
}
function openScope(s) {
  const w = s.w,
    r = items[w.cursor]
  sheet(
    '本組怎樣計算？',
    `<h3>${groupLabel(r)}</h3><p>${w.g.scope} 總共 ${w.g.ids.length} 款。只要非氫原子之間的連接和鍵級相同，即使畫法、編號、視角或立體排列不同，也只計算一次。</p>
 <h3>改接規則</h3><p>選擇只與一個非氫原子相連的末端原子，改接到另一個有空位的位置。保留鍵級後，系統會自動補足氫原子。碳、氧、氯、氫的正常價數分別為 4、2、1、1。</p>
 <p>${w.g.hint}</p>
 <h3>圓圈內的編號代表甚麼？</h3><p>編號用於對照畫面，重新排版後會更新。按系統命名法命名時，須另選主鏈和編定位置。</p>
 <p class="note">改接只會重畫分子模型，並不代表真實的化學反應。${r.family === 'o' ? '醚用作跨官能基比較延伸。' : ''}</p>`,
  )
}
function history(w) {
  const rows = traceLabels(w)
  sheet(
    '改接紀錄',
    `<p class="note">共 ${rows.length} 步，當中 ${w.repeat} 次為已收集的接法。按任一步驟，查看原子編號如何對應。</p><div class="list">${rows
      .reverse()
      .map(
        (z) =>
          `<button class="row" data-act="trace" data-index="${z.index - 1}"><span>${z.index}　${esc(z.to)}<small>${esc(z.change)}　·　${z.result}</small></span>${more()}</button>`,
      )
      .join('')}</div>`,
    { foot: btn('saveWork', '儲存紀錄', 'Save', 'primary') },
  )
}
export function trace(w, action, lock) {
  const a = items[action.source],
    b = items[action.dest],
    op = byMove(a, action.key)
  const map = mapAtoms(a, b, op.edited)
  const changed = reindex(a, op, map, b)
  const same = a.id === b.id
  const desc = action.fresh
    ? '成功找到一種新接法。'
    : same
      ? '將新圖轉向後重新配對，所有鍵均可一一對應。這一步只改變了畫法。'
      : '已建立過第 ' + (w.ids.indexOf(b.id) + 1) + ' 款。雖然編號位置不同，但非氫原子之間的鍵均能一一對應。'
  const why =
    op.mode === 'double'
      ? '原來的雙鍵變為單鍵，另一條單鍵變為雙鍵。'
      : op.was +
        1 +
        ' 號補回 ' +
        op.n +
        ' 個氫原子，' +
        (op.to + 1) +
        ' 號減少了 ' +
        op.n +
        ' 個氫原子。' +
        (op.from + 1) +
        ' 號保留原來的鍵級。'
  const badges = map.map((v, k) => '<span>' + (k + 1) + ' → ' + (v + 1) + '</span>').join('')
  const title = action.fresh ? '新結構' : '同一款結構'
  sheet(
    title,
    `<h3>${editLabel(a, op)}</h3><p>${desc}</p><div class="traceGrids">
 <div><b>原本 · ${esc(a.cn)}</b><canvas></canvas></div>
 <div><b>改接後 · 保留舊號碼</b><canvas></canvas></div>
 <div><b>收集冊 · ${esc(b.cn)}</b><canvas></canvas></div></div>
 <h3>逐個原子對照　原編號 → 收集冊編號</h3><div class="mapping">${badges}</div>
 <p>${why} 分子式仍為 ${a.f}。圖中的改接只用於比較結構，並不代表反應途徑。</p>
 <p class="note">橙色標示改動位置。中圖按新結構排列，保留改接前的編號。對稱位置可能有其他等效的編號配對。</p>`,
    {
      cls: 'wide',
      bind(d) {
        const [x, y, z] = $$('canvas', d)
        drawMini(x, a, {
          badges: true,
          select: op.mode === 'end' ? op.from : -1,
          bonds: op.mode === 'double' ? [op.from] : [],
          max: 70,
        })
        drawMini(y, changed.r, {
          badges: true,
          raw: changed.raw,
          select: op.mode === 'end' ? op.from : -1,
          bonds: op.mode === 'double' ? [op.to] : [],
          max: 70,
        })
        drawMini(z, b, { badges: true, max: 70 })
      },
      foot:
        btn('dismiss', '返回', '', 'light') +
        (lock
          ? ''
          : btn('duel', '用三維模型比較', 'Blend', 'primary', 'data-a="' + a.id + '" data-b="' + b.id + '"')),
    },
  )
}
function evidence(s, hint = false) {
  const w = s.w,
    q = w.pair
  const rows = [
    [
      '01',
      '先比較分子式',
      '分子式相同時，先找出碳鏈，逐一比較各原子與哪些原子相連，再核對單鍵和雙鍵。連接方式不同，便屬結構異構。',
    ],
    ['02', '觀察雙鍵兩側', '若開鏈分子含一條 C=C 雙鍵，而雙鍵兩端的碳原子各自連接兩種不同的基團，便可能出現順反異構。'],
    [
      '03',
      '找出手性碳',
      '若一個碳原子以單鍵連接四種不同的基團，試將模型與其鏡像疊合。本組對映異構的例子只涉及一個手性中心。',
    ],
    [
      '04',
      '最後比較排列方式',
      '轉動整個模型或繞可旋轉的單鍵轉動，都不會改變原子的連接方式。投影圖不同，仍可能是同一個分子。',
    ],
  ]
  if (hint)
    return sheet(
      '怎樣分辨？',
      rows.map(([n, t, body]) => '<h3>' + n + '　' + t + '</h3><p>' + body + '</p>').join(''),
    )
  const same = q.kind === 'same'
  const stereo = q.kind === 'cis' || q.kind === 'mirror' || (same && q.a.r.v.length > 1)
  const extra =
    q.kind === 'mirror'
      ? '粗楔較闊的一端朝向你，虛楔較闊的一端遠離你。'
      : q.kind === 'structure'
        ? '橙線標出重新配對編號後仍無法對應的鍵。'
        : q.kind === 'cis'
          ? '沿雙鍵畫一條延長線，觀察雙鍵兩端碳原子所連接的氫原子。'
          : '即使繞單鍵轉動，原子的鄰接關係和鍵級也沒有改變。'
  sheet(
    answers[q.kind] + ' · ' + q.a.r.f,
    `<p>${esc(q.evidence[1])}</p><div class="proofGrid">${[q.a, q.b].map((entry, k) => `<div><b>${letters[k]}　${esc(describeVariant(entry.r, entry.v))}</b><canvas></canvas><small>${esc(entry.r.en)}</small></div>`).join('')}</div>
 <p>${esc(q.evidence[2])}</p><p>${esc(extra)}</p>
 <h3>模型怎樣對齊？</h3>
 <p>系統先配對元素和非氫原子之間的鍵，然後旋轉模型，不作鏡面反射。${q.flex ? '疊合過程額外示範中間單鍵扭回 120°。' : '系統會盡量縮短對應的非氫原子之間的距離。'} 判斷時須比較原子的連接方式和立體構型。兩個構象未能立即疊合，並不足以證明它們是兩種化合物。</p>`,
    {
      cls: 'wide',
      bind(d) {
        $$('canvas', d).forEach((c, k) => {
          const e = k ? q.b : q.a
          drawMini(c, e.r, {
            variant: e.v,
            stereo,
            reverse: k && !stereo,
            flip: k && !stereo,
            bonds: k ? q.match.right : q.match.left,
            max: 91,
          })
        })
      },
    },
  )
}
export function thermalSource(q) {
  return `<a href="${q.url}" target="_blank" rel="noopener noreferrer">NIST　${q.k} K ${svg('ArrowUpRight', 14)}</a>`
}
function sample(w, k, lock) {
  const q = w.bath.rows[k]
  sheet(
    letters[k] + ' · ' + q.name,
    `<div class="sampleBox">${mini(q.r.id, q.v).replace('<canvas ', '<canvas data-stereo ')} </div><h3>${q.r.f}　${esc(q.r.en)}</h3><p>溫度設為 ${showT(w.temp)}，1 標準大氣壓下預期為${phaseName[phase(q, w.temp)]}。正常沸點約 ${showT(q.bp)}${q.mp === null ? '' : '，熔點約 ' + showT(q.mp)}。</p>
  <p>${w.bath.why}</p><p class="note">${thermalSource(q)}　點擊開啟物性資料。</p>`,
    {
      bind: (d) => drawMini($('canvas', d), q.r, { stereo: true, variant: q.v }),
      foot: lock
        ? ''
        : btn(
            'setMol',
            q.r.v.length > 1 ? '按相同方式連接' : '從這款開始',
            'Boxes',
            'primary',
            'data-key="' + q.r.id + '"',
          ),
    },
  )
}
export function laboratory({ s, refresh, switchTo, clear }) {
  const close = (b) => b.closest('dialog')?.close()
  return {
    library: () => library(s),
    collection: () => openCollection(s),
    recall: (b) => {
      close(b)
      clear()
      s.w.cursor = b.dataset.key
      refresh({ top: true })
    },
    scope: () => openScope(s),
    history: () => history(s.w),
    trace: (b) => {
      close(b)
      trace(s.w, s.w.steps[b.dataset.index] || s.last, s.lock)
    },
    duel: (b) => {
      close(b)
      switchTo(pairSpec({ a: b.dataset.a, b: b.dataset.b }), { restart: true })
    },
    pairSelect: (b) => {
      close(b)
      pairSelect(s, switchTo)
    },
    pair: (b) => {
      close(b)
      switchTo(pairSpec(cases[+b.dataset.k]), { restart: true })
    },
    buildGroup: (b) => {
      close(b)
      switchTo(buildSpec(starter(b.dataset.key)))
    },
    setMol: (b) => {
      close(b)
      switchTo(buildSpec(b.dataset.key))
      if (s.w.cursor !== b.dataset.key) {
        clear()
        s.w.cursor = b.dataset.key
        refresh({ top: true })
      }
    },
    setBath: (b) => {
      close(b)
      switchTo(heatSpec(b.dataset.key), { restart: true })
    },
    hintPair: () => evidence(s, true),
    evidence: () => evidence(s),
    sample: (b) => sample(s.w, +b.dataset.index, s.lock),
    myGuesses: () => {
      const w = s.w
      sheet(
        '你的判斷 · ' + showT(w.spec.temp),
        w.bath.rows
          .map(
            (q, i) =>
              `<h3>${letters[i]}　${esc(q.name)}</h3><p>你的預測${phaseName[w.guesses[i]]}，數據顯示${phaseName[phase(q, w.spec.temp)]}。正常沸點約 ${showT(q.bp)}。</p>`,
          )
          .join(''),
        { foot: btn('retry', '重新預測', 'RotateCcw', 'primary') },
      )
    },
    reset: () => {
      if (!s.w.steps.length) return switchTo(s.w.spec, { restart: true })
      sheet(
        '從第一款重新開始？',
        '<p>本輪收集的 ' + s.w.ids.length + ' 款結構及改接紀錄將會清除。已下載的檔案會保留。</p>',
        {
          foot:
            btn('dismiss', '保留進度', '', 'light') +
            btn('confirmRestart', '重新開始', 'RotateCcw', 'primary'),
        },
      )
    },
    confirmRestart: (b) => {
      close(b)
      switchTo(s.w.spec, { restart: true })
    },
  }
}
