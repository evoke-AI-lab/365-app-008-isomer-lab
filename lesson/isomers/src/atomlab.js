import { $, $$, button as btn, esc, touchPoint, sheet } from './ui.js'
import { atomName, adjacency } from './graph.js'
import { rawXYZ, startPose, norm, qmul, roll, clamp } from './space.js'
import { fitCanvas, diagram, locateDiagram } from './diagram.js'
import { bentGrid } from './chain.js'
import { draw3, studio, layout3, pick, write, roundRect, disk } from './render.js'
import { classesAt, chlorineAt, chlorineClasses, measurement, substituted } from './locations.js'
const ids = (xs) => xs.map((i) => i + 1).join('、')
const kind = (a) => ({ C: '碳', O: '氧', Cl: '氯' })[a]
const sgn = (from, to, n) => from + 1 + [' · ', ' — ', ' ＝ '][n] + (to + 1)
export function atomLab(r, view) {
  let q = (view?.q || startPose(r)).slice(),
    mode = 'link',
    route = [],
    product = null,
    showProduct = false,
    h = true,
    points = [],
    f,
    turn = 0,
    answer = new Set(),
    graded = false,
    found = [],
    history = [],
    note = '',
    active = null,
    reveal = false,
    zoom = 1
  const positions = classesAt(r),
    products = chlorineClasses(r)
  const nodes = r.a.map((_, i) => i),
    raw = rawXYZ(r)
  const choices = [
    ['link', '對照量度'],
    ['match', '找出相同位置'],
    ...(products.length ? [['replace', '一氯取代']] : []),
  ]
  const d = sheet(
    '原子對照台',
    `<div class="labSelect"><strong>${esc(r.cn)}　${r.f}</strong><div class="miniTabs">${choices.map(([k, title]) => btn('changeLab', title, '', '', `data-ch="${k}"`)).join('')}</div></div>
 <div class="labPair">
 <div class="atomViewer"><canvas id="atomScene" tabindex="0" aria-label="可轉動分子。用方向鍵旋轉，數字選擇非氫原子。"></canvas>
 <div class="labCamera"><span>拖動旋轉</span><div>${btn('labHydrogen', '顯示氫原子', '', 'square hbutton')}${btn('labReset', '回復視角', 'Focus', 'square')}</div></div></div>
 <div class="formulaViewer"><canvas id="labSketch" aria-label="同一分子的簡明結構式，可按編號選擇。"></canvas><div class="labKeys" aria-label="原子編號"></div></div></div>
 <div class="labExplain" aria-live="polite"></div>
 <p class="labLimit"></p>`,
    { cls: 'atomLab' },
  )
  const can = $('#atomScene', d),
    sketch = $('#labSketch', d),
    msg = $('.labExplain', d),
    foot = $('.labLimit', d)
  const get = (k) => $('[data-act="' + k + '"]', d)
  const using = (m) => mode === m
  const target = () => positions[turn]
  const anchor = () => target()[0]
  const col = (i) =>
    using('link')
      ? ['gold', 'aqua', 'violet'][route.indexOf(i)]
      : using('match')
        ? i === anchor()
          ? 'gold'
          : graded && target().includes(i)
            ? 'aqua'
            : undefined
        : active === i
          ? 'gold'
          : history.includes(i)
            ? 'aqua'
            : undefined
  function model(fast = false) {
    const frame = fitCanvas(can, fast ? 1 : 1.88)
    if (!frame) return
    const { g, w, h: height } = frame
    studio(g, w, height, { centred: true })
    const box = { x: 21, y: 16, w: w - 42, h: height - 71 }
    const tones = Object.fromEntries(nodes.filter((i) => col(i)).map((i) => [i, col(i)]))
    const displayed = showProduct && product ? product : r
    const obj = layout3(displayed, displayed === r ? raw : rawXYZ(displayed), q, { h })
    const { p } = draw3(g, box, displayed, obj, {
      tones,
      h,
      zoom,
      quality: fast ? 0.88 : 1.67,
      clip: { x: 0, y: 0, w, h: height },
    })
    points = p
    if (using('replace')) {
      const n = displayed === r ? '原分子' : '綠色 Cl　·　取代後'
      roundRect(g, 10, 10, displayed === r ? 76 : 143, 31, 10, '#071e32cc')
      write(g, n, 22, 26, 13, displayed === r ? '#f6fdff' : '#81f4bf', 650)
      if (displayed !== r) {
        const chl = p[r.a.length],
          visible = pick(p, chl.x, chl.y, 0) === chl.i
        g.save()
        if (!visible) g.setLineDash([4, 4])
        disk(g, chl.x, chl.y, chl.r + 3, null, '#7dffbb', 1.5)
        g.setLineDash([])
        write(g, 'Cl', chl.x, chl.y, clamp(chl.r * 0.74, 12, 18), '#ffffff', 700, 'center')
        g.restore()
      }
    }
    if (using('link') && route.length > 1) {
      g.save()
      g.lineCap = 'round'
      for (let j = 1; j < route.length; j++) {
        const a = p[route[j - 1]],
          b = p[route[j]]
        g.beginPath()
        g.moveTo(a.x, a.y)
        g.lineTo(b.x, b.y)
        g.lineWidth = 5
        g.strokeStyle = '#0b183aa1'
        g.stroke()
        g.setLineDash([6, 5])
        g.strokeStyle = '#fff6b9'
        g.lineWidth = 2
        g.stroke()
        g.setLineDash([])
      }
      g.restore()
    }
    for (const i of nodes) {
      const a = p[i]
      const visible = pick(p, a.x, a.y, 0) === i
      if (!visible && !col(i)) continue
      if (using('match') && !graded && i !== anchor()) continue
      const mark = using('match') && i === anchor() && !graded ? '?' : String(i + 1)
      const rr = clamp(a.r * 0.504, 9, 15),
        tone = col(i)
      g.save()
      if (tone) {
        if (!visible) g.setLineDash([3, 4])
        disk(
          g,
          a.x,
          a.y,
          a.r + 3,
          null,
          tone === 'gold' ? '#ffe1a0' : tone === 'aqua' ? '#86f3e6' : '#e6bcff',
          1.8,
        )
        g.setLineDash([])
      }
      disk(
        g,
        a.x,
        a.y,
        rr,
        tone === 'gold'
          ? '#9b4800'
          : tone === 'aqua'
            ? '#026756'
            : tone === 'violet'
              ? '#5131b1'
              : '#0918328a',
        tone ? '#ffffffb3' : null,
      )
      write(g, mark, a.x, a.y + 0.16, rr * 1.28, '#ffffff', 720, 'center')
      g.restore()
    }
  }
  function sketchView() {
    const fr = fitCanvas(sketch)
    if (!fr) return
    const { g, w, h } = fr
    const legal = using('match')
      ? graded
        ? target()
        : [...answer]
      : using('link')
        ? route.slice(1)
        : history
    const select = using('link') ? route[0] : using('replace') ? active : graded ? anchor() : -1
    f = diagram(
      g,
      r,
      { x: 8, y: 6, w: w - 16, h: h - 12 },
      {
        badges: true,
        max: 99,
        legal,
        select,
        violet: using('link') ? route[2] : null,
        raw: r.row >= 6 && w / r.row < 57 ? bentGrid(r).xy : undefined,
      },
    )
  }
  function select(i) {
    const shown = showProduct && product ? product : r
    if (i < 0 || i >= shown.full.length) return
    if (i >= shown.a.length) i = shown.host[i - shown.a.length]
    if (i === r.a.length) i = active
    if (i == null || i >= r.a.length) return
    if (using('link')) {
      if (route.includes(i)) route = route.length === 1 ? [] : [i]
      else if (route.length === 3) route = [i]
      else route.push(i)
    } else if (using('match')) {
      if (graded) return
      if (answer.has(i)) answer.delete(i)
      else answer.add(i)
    } else {
      active = i
      product = substituted(r, i)
      showProduct = !!product
      const v = chlorineAt(r, i)
      if (!v) note = `第 ${i + 1} 號碳原子沒有連接氫原子，無法進行取代。`
      else {
        const old = found.find((k) => k.key === v.key)
        if (!old) found.push({ ...v, i })
        if (!history.includes(i)) history.push(i)
        note = old
          ? old.i === i
            ? '已試過這個位置。'
            : `與 ${old.i + 1} 號重複。從另一方向繪圖，所有鍵仍可逐一配對。`
          : `新連接，第 ${found.length} 款。`
        if (v.hit) note += '　' + v.hit.cn
      }
    }
    draw()
  }
  function inspect() {
    const measure = measurement(r, route)
    let headline = '按結構式或模型，選一個非氫原子。',
      detail = '選兩個原子量度中心距離，選三個量度角度。拖動模型以轉換視角。'
    if (route.length === 1) {
      const i = route[0]
      const at = r.adj[i].map(([j, n]) => sgn(i, j, n)).join('　')
      headline = `${i + 1} 號${kind(r.a[i])}　${atomName(r, i)}`
      detail = `連接　${at}　·　另接 ${r.h[i]} 個氫原子。再選一個原子量度中心距離。`
    } else if (measure) {
      const path = route.slice(1).map((v, i) => adjacency(r, route[i], v))
      const bonded = path.every((n) => n > 0)
      headline = `${route.map((i) => i + 1).join(' — ')}　${route.length === 2 ? (bonded ? '鍵長' : '中心距離') : bonded ? '鍵角' : '三點夾角'} ${measure.value.toFixed(route.length === 2 ? 3 : 1)} ${measure.unit}`
      detail =
        (bonded ? '' : '所選原子未逐一相連。') +
        (route.length === 2
          ? '再選第三個原子，以第二個原子為頂點量度角度。'
          : '頂點是 ' + (route[1] + 1) + ' 號。改變視角後，讀數會改變嗎？')
    }
    return `<div><b>${headline}</b><p>${detail}</p></div>${btn('clearPoints', '重新選擇', 'RotateCcw', 'light')}`
  }
  function match() {
    const correct = target().length === answer.size && target().every((i) => answer.has(i))
    let headline = '問號可以對應平面圖上的哪些位置？',
      detail = '圈出所有可以對應的位置。從這個原子開始，沿每條鍵比較元素和鍵級。'
    if (graded) {
      headline = (correct ? '全部吻合。' : '再沿每條支鏈觀察。') + '　可配對 ' + ids(target()) + ' 號。'
      detail = `你選了 ${ids([...answer].sort((a, b) => a - b))} 號。${target().length > 1 ? '橙色和綠色位置互換後，各條支鏈仍可一一配對。' : '只有一個位置符合整個分子的連接方式。'}`
    }
    return `<div><b>${headline}</b><p>${detail}</p></div>${graded ? btn('nextMatch', turn + 1 === positions.length ? '再試一次' : '下一組', 'ArrowRight', 'primary') : btn('gradeMatch', '核對', 'CheckCheck', 'primary', answer.size ? '' : 'disabled')}`
  }
  function replace() {
    const finished = found.length === products.length
    let lead = finished
      ? '找齊 ' + products.length + ' 款連接。'
      : reveal
        ? '核對位置，共 ' + products.length + ' 款。'
        : '每次用一個氯原子取代一個氫原子，可得多少種結構？'
    const bits = products
      .filter((p) => finished || reveal || found.some((k) => k.key === p.key))
      .map((v, i) => {
        const seen = v.sites.filter((k) => history.includes(k))
        return `<button data-hit="${v.sites[0]}" aria-pressed="${v.sites.includes(active)}">${ids(finished || reveal ? v.sites : seen)} 號${v.hit ? '　' + esc(v.hit.cn) : ''}</button>`
      })
    return `<div><b>${lead}</b><p>${note || '按一個連有氫原子的碳原子。每次均從同一個原分子開始，重複的位置只計一次。'}${finished ? '' : '　已找到 ' + found.length + ' 款。'}</p>${bits.length ? ' <div class="labFound">' + bits.join('') + '</div>' : ''}</div>
   <div class="formCompare">${product ? btn('switchProduct', showProduct ? '查看原分子' : '查看氯代物', 'ArrowLeftRight', 'primary') : ''}${finished || reveal ? btn('newSites', '重新試', 'RotateCcw', 'light') : btn('reviewSites', '查看所有位置', 'CheckCheck', 'light')}</div>`
  }
  function draw() {
    const old = $('.labKeys', d).contains(document.activeElement) ? document.activeElement.dataset.atom : null
    $$('[data-ch]', d).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ch === mode)))
    get('labHydrogen').setAttribute('aria-pressed', String(h))
    const marked = using('link') ? route : using('match') ? (graded ? target() : [...answer]) : history
    $('.labKeys', d).innerHTML = nodes
      .map(
        (i) =>
          `<button class="nodeKey" aria-label="${i + 1} 號 ${atomName(r, i)}" aria-pressed="${marked.includes(i)}" data-atom="${i}" ${using('match') && graded ? 'disabled' : ''}>${i + 1}</button>`,
      )
      .join('')
    if (old) $('[data-atom="' + old + '"]', d)?.focus({ preventScroll: true })
    msg.innerHTML = using('link') ? inspect() : using('match') ? match() : replace()
    foot.textContent = using('link')
      ? '按氫原子會選取與它相連的非氫原子。讀數根據 RDKit 單一構象的三維座標計算，並非實測值。虛線圈代表位置受遮擋。'
      : using('match')
        ? '只考慮元素、氫原子數目和鍵級，忽略立體方向。結果不適用於判斷立體異構或核磁共振等效性。'
        : '延伸活動中，平面圖保留原分子，立體圖可切換。只計算一氯取代後的連接方式，忽略立體異構。模型不會預測比例或反應條件。含四個或五個碳原子的例子附有分子庫名稱。'
    model()
    sketchView()
  }
  function clear() {
    route = []
    product = null
    showProduct = false
    answer.clear()
    graded = false
    history = []
    found = []
    note = ''
    active = null
    reveal = false
  }
  d.addEventListener('click', (e) => {
    const b = e.target.closest('button')
    if (!b || b.disabled) return
    if (b.dataset.atom != null) return select(+b.dataset.atom)
    if (b.dataset.hit != null) return select(+b.dataset.hit)
    switch (b.dataset.act) {
      case 'changeLab':
        mode = b.dataset.ch
        turn = 0
        clear()
        break
      case 'labHydrogen':
        h = !h
        break
      case 'labReset':
        q = startPose(r)
        zoom = 1
        break
      case 'clearPoints':
        route = []
        break
      case 'newSites':
        clear()
        break
      case 'gradeMatch':
        graded = true
        break
      case 'nextMatch':
        turn = (turn + 1) % positions.length
        clear()
        break
      case 'switchProduct':
        showProduct = !showProduct
        break
      case 'reviewSites':
        reveal = true
        break
      default:
        return
    }
    draw()
  })
  let grab
  can.onpointerdown = (e) => {
    if (e.button !== 0) return
    can.setPointerCapture(e.pointerId)
    grab = { x: e.clientX, y: e.clientY, q, move: false }
  }
  can.onpointermove = (e) => {
    if (!grab) return
    const dx = e.clientX - grab.x,
      dy = e.clientY - grab.y
    if (!grab.move && Math.hypot(dx, dy) < 4) return
    grab.move = true
    q = norm(qmul(roll(dx * 0.012, dy * 0.012), grab.q))
    model(true)
  }
  can.onpointercancel = can.onlostpointercapture = () => {
    grab = null
  }
  can.onpointerup = (e) => {
    if (!grab) return
    if (!grab.move && !using('match')) select(pick(points, ...touchPoint(e, can)))
    else model()
    grab = null
  }
  sketch.onclick = (e) => {
    if (f) select(locateDiagram(f, ...touchPoint(e, sketch)))
  }
  can.onkeydown = (e) => {
    if (/^[1-9]$/.test(e.key) && Number(e.key) <= nodes.length) return select(+e.key - 1)
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', '+', '-'].includes(e.key)) return
    e.preventDefault()
    e.stopPropagation()
    if (e.key === 'Home') {
      q = startPose(r)
      zoom = 1
    } else if (e.key === '+' || e.key === '-') zoom = clamp(zoom * (e.key === '+' ? 1.13 : 0.88), 0.69, 1.53)
    else
      q = norm(
        qmul(
          roll(
            e.key === 'ArrowLeft' ? -0.19 : e.key === 'ArrowRight' ? 0.19 : 0,
            e.key === 'ArrowUp' ? -0.19 : e.key === 'ArrowDown' ? 0.19 : 0,
          ),
          q,
        ),
      )
    model()
  }
  sketch.redrawDiagram = sketchView
  can.redrawDiagram = () => model()
  draw()
}
