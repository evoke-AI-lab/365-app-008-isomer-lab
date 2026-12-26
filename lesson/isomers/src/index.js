// icons: Maximize Minimize2 Pencil Eraser
import { blackboard } from './blackboard.js'
import { svg } from './ui.js'
import { bentGrid } from './chain.js'
import { pathExercise } from './path-ui.js'
import { exportsFor } from './exports.js'
import { info } from './info.js'
import { teaching } from './teaching.js'
import { laboratory } from './library.js'
import { $, $$, button as btn, esc, say, actions, touchPoint } from './ui.js'
import {
  initial,
  pairSpec,
  heatSpec,
  lessonCode,
  session,
  commit,
  undo,
  nextStep,
  decodeLesson,
} from './lessons.js'
import { items, byMove, moveKey, atomName } from './graph.js'
import { cases } from './compare.js'
import { baths, readout, showT } from './thermal.js'
import { shell, stageText, summary, content, bathRows } from './shell.js'
import { stage } from './stage.js'
import { drawMini, locateDiagram } from './diagram.js'

import { atomLab } from './atomlab.js'
function main() {
  $('#app').innerHTML = shell()
  blackboard({
    caption: '同一個分子？',
    scene: '.scene',
    tools: '.tools',
    svg,
    commands: (get) =>
      get('#temp')
        ? [
            ['#temp', '溫度', (v) => v + '°C'],
            ['[data-act=baseline]', '原溫度'],
          ]
        : get('#align')
          ? [
              ['#align', '疊合', (v) => v + '%'],
              ['[data-act=replay]', '重播'],
            ]
          : [['[data-act=use]'], ['[data-act=undo]'], ['[data-act=atomLab]']],
  })
  const main = $('#work')
  // A touch release can redraw and scroll the lab before the compatibility
  // click. Do not let that click hit a completely different control underneath.
  let touchAction = false
  document.addEventListener(
    'pointerdown',
    (e) => {
      touchAction = e.pointerType === 'touch' && !!e.target.closest('.editBox .spots,#model')
    },
    true,
  )
  document.addEventListener(
    'click',
    (e) => {
      if (touchAction && e.detail) {
        e.preventDefault()
        e.stopImmediatePropagation()
      }
      touchAction = false
    },
    true,
  )
  const prefs = matchMedia('(prefers-reduced-motion: reduce)')
  const s = {
    mode: 'build',
    w: null,
    lock: false,
    pick: -1,
    edit: 'end',
    tip: null,
    helper: '',
    last: null,
    full: false,
    h: true,
    particles: !prefs.matches,
    aligned: false,
    mix: 0,
  }
  const catalogue = new Map(),
    recent = { ...initial }
  let slot
  const clear = () => {
    s.pick = -1
    s.tip = null
    s.edit = 'end'
    s.helper = ''
    s.last = null
  }
  const r = () => items[s.w.cursor]
  function meter(n) {
    s.mix = n
    const old = s.aligned
    s.aligned = n > 0.93
    if ($('#align')) $('#align').value = Math.round(n * 100)
    if (old !== s.aligned && s.mode === 'compare') {
      const text = $('.mapFoot .caption')
      if (text)
        text.textContent = s.aligned
          ? s.w.pair.kind === 'same'
            ? '兩個模型重疊'
            : '青色 A · 橙色 B'
          : '拖動 A 或 B，轉至另一面'
    }
  }
  const viewer = stage(s, {
    pick: (i) => (s.edit === 'double' ? say('請在簡明結構式上選擇以綠圈標示的鍵。') : choose(i)),
    meter,
  })
  function switchTo(spec, { lock = s.lock, restart = false, loaded = null, scroll = true } = {}) {
    const id = (lock ? 'class-' : 'lab-') + lessonCode(spec)
    const changingMode = s.mode !== spec.mode
    if (s.w) catalogue.set(slot, s.w)
    s.lock = lock
    s.mode = spec.mode
    slot = id
    s.w = loaded || (!restart && catalogue.get(id)) || session(spec)
    if (!lock) recent[s.mode] = spec
    if (changingMode || lock) {
      s.h = true
      s.full = false
    }
    clear()
    s.aligned = false
    s.mix = 0
    if (s.mode === 'build' && s.w.cursor === 'p5b' && !s.w.steps.length && !lock) {
      s.pick = 3
      s.tip = byMove(r(), 'T31')
    }
    refresh({ top: scroll })
  }
  function refresh({ top = false, pop = false } = {}) {
    const prev = document.activeElement
    const act = prev?.dataset?.act
    const hasFocus = main.contains(prev) || $('.over').contains(prev)
    if ($('#paper').childElementCount) $('#paper').replaceChildren()
    $('#app').classList.toggle('locked', s.lock)
    $('#app').dataset.mode = s.mode
    $('nav').hidden = !s.lock ? false : true
    $('.lessonBar').hidden = !s.lock
    if (s.lock)
      $('.lessonBar').innerHTML =
        '<b>課堂挑戰　' + esc(s.w.code) + '</b>' + btn('leave', '返回探索', 'X', 'text')
    for (const t of $$('nav button')) t.setAttribute('aria-pressed', String(t.dataset.mode === s.mode))
    $('.over').innerHTML = stageText(s)
    $('#srmodel').textContent = summary(s)
    main.innerHTML = content(s)
    if (hasFocus && act) {
      const sel =
        '[data-act="' + act + '"]' + (prev.dataset.index ? '[data-index="' + prev.dataset.index + '"]' : '')
      $(sel, main)?.focus({ preventScroll: true })
    }
    if (top) {
      main.scrollTop = 0
      if (innerWidth <= 940) window.scrollTo(0, 0)
    }
    if (s.mode === 'build') {
      drawFormula()
      installDrag()
    }
    viewer.refresh(pop)
    if (s.mode === 'compare' && s.w.revealed) meter(viewer.view.align || 0)
  }
  let ink,
    drag = null,
    writing
  const folds = new Map()
  function drawFormula() {
    const c = $('#draw')
    if (!c) return
    const rec = r()
    const targets = rec.moves.filter((v) => v.from === s.pick && v.mode === 'end').map((v) => v.to)
    const edges = new Set(rec.moves.filter((v) => v.mode === 'double').map((v) => v.to))
    const d = s.edit === 'double'
    const narrow = rec.row >= 6 && c.clientWidth / (rec.row - 0.16) < 52
    if (narrow && !folds.has(rec.id)) folds.set(rec.id, bentGrid(rec).xy)
    writing = narrow ? folds.get(rec.id) : undefined
    const fit = drawMini(c, rec, {
      raw: writing,
      badges: true,
      select: s.pick,
      legal: targets,
      focus: s.tip?.to,
      max: 91,
      double: d ? edges : null,
    })
    if (!fit) return
    ink = fit
    const spots = $('.spots')
    const ids = d ? fit.edges.filter((v) => edges.has(v.i)) : fit.nodes
    const tab = spots.contains(document.activeElement) ? document.activeElement.dataset.i : null
    spots.replaceChildren(
      ...ids.map((p) => {
        const b = document.createElement('button'),
          i = p.i
        b.dataset.i = i
        const w = d
          ? Math.min(fit.step * 0.83, Math.max(37, fit.step * 0.42))
          : Math.min(fit.step * 0.85, Math.max(p.w + 8, 39))
        const h = d
          ? Math.min(fit.step * 0.79, Math.max(37, fit.step * 0.42))
          : Math.min(fit.step * 0.79, Math.max(p.h + 15, 39))
        Object.assign(b.style, { left: p.x + 'px', top: p.y + 'px', width: w + 'px', height: h + 'px' })
        b.title = d
          ? '將雙鍵移到 ' + (p.a + 1) + ' 和 ' + (p.b + 1) + ' 號之間'
          : i +
            1 +
            ' 號 ' +
            atomName(rec, i) +
            (targets.includes(i) ? '，可連接至此' : rec.adj[i].length === 1 ? '，末端' : '，鏈內')
        b.setAttribute('aria-label', b.title)
        if (!d) b.setAttribute('aria-pressed', String(i === s.pick))
        b.onclick = (e) => {
          if (!e.detail) choose(i)
        }
        return b
      }),
    )
    if (tab !== null) $('[data-i="' + tab + '"]', spots)?.focus({ preventScroll: true })
  }
  new ResizeObserver(() => {
    if (!drag) drawFormula()
  }).observe(main)
  function installDrag() {
    const spots = $('.spots')
    spots.onpointerdown = (e) => {
      const b = e.target.closest('button')
      if (e.button !== 0 || drag || !b) return
      drag = { ref: e.pointerId, idx: +b.dataset.i, x: e.clientX, y: e.clientY }
      spots.setPointerCapture(e.pointerId)
    }
    spots.onpointermove = (e) => {
      if (!drag || drag.ref !== e.pointerId || s.edit === 'double') return
      const c = $('#draw'),
        [x, y] = touchPoint(e, c)
      if (!drag.dragging && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return
      drag.dragging = true
      const rec = r(),
        from = drag.idx,
        hit = locateDiagram(ink, x, y)
      const legal = rec.moves.filter((v) => v.from === from && v.mode === 'end').map((v) => v.to)
      ink = drawMini(c, rec, { raw: writing, badges: true, select: from, legal, focus: hit, max: 91 })
      const g = c.getContext('2d')
      g.beginPath()
      g.moveTo(ink.nodes[from].x, ink.nodes[from].y)
      g.lineTo(x, y)
      g.setLineDash([3, 4])
      g.strokeStyle = '#a75309'
      g.lineWidth = 2.5
      g.stroke()
      g.setLineDash([])
    }
    function end(e) {
      if (!drag || drag.ref !== e.pointerId) return
      const prev = drag
      drag = null
      if (e.type !== 'pointerup') return drawFormula()
      if (!prev.dragging) return choose(prev.idx)
      const target = locateDiagram(ink, ...touchPoint(e, $('#draw')))
      if (target === prev.idx || target < 0) return drawFormula()
      const op = r().moves.find((v) => v.mode === 'end' && v.from === prev.idx && v.to === target)
      if (op) return edit(op)
      drawFormula()
      say('請從末端原子開始，拖動至有空位的原子。')
    }
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
      spots.addEventListener(event, end)
  }
  function choose(i) {
    if (s.mode !== 'build') return
    const rec = r()
    if (s.edit === 'double') {
      const op = rec.moves.find((v) => v.mode === 'double' && v.to === i)
      if (op) return edit(op)
      return say('請按平面結構式上以綠圈標示的鍵。')
    }
    if (i === s.pick) {
      clear()
      return refresh()
    }
    const op = rec.moves.find((v) => v.mode === 'end' && v.from === s.pick && v.to === i)
    if (op) return edit(op)
    if (rec.moves.some((v) => v.mode === 'end' && v.from === i)) {
      clear()
      s.pick = i
      refresh()
      return
    }
    if (s.pick < 0) return say('請選擇只與一個非氫原子相連的末端原子。')
    const [old, n] = rec.adj[s.pick][0]
    say(
      old === i
        ? '這個原子已連接在此處。'
        : rec.h[i] < n
          ? '這裏的可用價數不足。請選擇綠色位置。'
          : '改接後會超出本組的官能基範圍。',
    )
  }
  function edit(op) {
    if (!op) return
    const action = commit(s.w, s.w.cursor, moveKey(op))
    if (!action) return say('已記錄 600 步。請先匯出，再開新一輪。')
    clear()
    s.last = action
    refresh({ pop: true })
    if (s.w.revealed && action.fresh) say('已集齊 ' + s.w.g.ids.length + ' 款！開啟收集冊逐一查看。')
    if (innerWidth < 941 && window.scrollY > areaThreshold())
      window.scrollTo({ top: Math.max(0, $('.scene').offsetTop - 6), behavior: 'instant' })
  }
  function areaThreshold() {
    return $('.scene').offsetTop + 80
  }
  function hint() {
    const path = nextStep(s.w)
    if (!path?.length) return
    clear()
    const op = path[0]
    if (op.mode === 'end') {
      s.pick = op.from
      s.tip = op
      s.helper =
        path.length > 1
          ? '建立下一種新結構最少需要 ' + path.length + ' 步。先改接這個原子，再按提示。'
          : '試將 ' + (op.from + 1) + ' 號接到 ' + (op.to + 1) + ' 號，觀察改接前後的分別。'
    } else {
      s.edit = 'double'
      say('將雙鍵移到 ' + op.span.map((i) => i + 1).join(' 和 ') + ' 號之間。')
    }
    refresh()
  }
  function temp(t) {
    if (s.mode !== 'heat' || (s.lock && !s.w.revealed)) return
    const w = s.w
    w.temp = Math.max(w.bath.min, Math.min(w.bath.max, t))
    $('#tempLabel').textContent = showT(w.temp)
    $('#temp').setAttribute('aria-valuetext', showT(w.temp))
    $('#temp').value = w.temp
    $('#summary').textContent = readout(w.bath, w.temp)
    $('.samples').innerHTML = bathRows(w)
    viewer.draw()
  }
  main.addEventListener('input', (e) => {
    if (e.target.id === 'temp') temp(+e.target.value)
    if (e.target.id === 'align') viewer.align(+e.target.value / 100)
    if (e.target.id === 'reason') s.w.reason = e.target.value
  })
  main.addEventListener('change', (e) => {
    const i = e.target.dataset.sample
    if (i === undefined) return
    s.w.guesses[+i] = e.target.value
    $('[data-act=reveal]').disabled = s.w.bath.rows.some((_, j) => !s.w.guesses[j])
  })
  function next() {
    const idx = cases.findIndex((o) => o.a === s.w.spec.a && o.b === s.w.spec.b && o.flex === s.w.spec.flex)
    switchTo(pairSpec(cases[(idx + 1) % cases.length]), { restart: true })
  }
  function reveal() {
    if (s.mode === 'compare' && !s.w.chosen) return
    if (s.mode === 'heat' && s.w.bath.rows.some((_, i) => !s.w.guesses[i])) return
    s.w.revealed = true
    refresh({ top: true })
    if (s.mode === 'compare') viewer.play()
  }
  const common = { s, viewer, refresh, switchTo, recent, clear }
  actions({
    mode: (b) => {
      const mode = b.dataset.mode
      if (s.lock || mode === s.mode) return
      let spec = recent[mode]
      if (s.mode === 'build' && mode === 'heat' && baths[r().group]) spec = heatSpec(r().group)
      switchTo(spec)
    },
    atomLab: () => {
      if (s.mode === 'build' && !s.lock) {
        if (viewer.active) viewer.spin()
        atomLab(r(), viewer.view)
      }
    },
    seeHeat: () => switchTo(heatSpec(r().group, 25), { restart: true }),
    full: () => {
      s.full = true
      refresh()
    },
    ball: () => {
      s.full = false
      refresh()
    },
    hydrogen: () => {
      s.h = !s.h
      refresh()
    },
    spin: () => viewer.spin(),
    home: () => viewer.reset(),
    particles: () => {
      s.particles = !s.particles
      refresh()
    },
    use: () => edit(s.tip),
    clear: () => {
      clear()
      refresh()
    },
    shift: () => {
      const previous = s.edit
      clear()
      if (previous === 'end') s.edit = 'double'
      refresh()
    },
    hint,
    undo: () => {
      undo(s.w)
      clear()
      refresh({ pop: true })
    },
    guess: (b) => {
      s.w.chosen = b.dataset.choice
      for (const n of $$('.pick', main)) n.setAttribute('aria-pressed', String(n === b))
      $('[data-act=reveal]').disabled = false
    },
    reveal,
    next,
    replay: () => viewer.play(),
    retry: (b) => {
      b.closest('dialog')?.close()
      switchTo(s.w.spec, { restart: true })
    },
    baseline: () => temp(s.lock ? s.w.spec.temp : 25),
    path: () => pathExercise(r()),
    ...laboratory(common),
    ...teaching(common),
    ...info(common),
    ...exportsFor(common),
  })
  const loadHash = () => {
    const code = location.hash.slice(1)
    const spec = decodeLesson(code)
    if (spec) {
      for (const d of $$('dialog[open]')) d.close()
      switchTo(spec, { lock: true, restart: true })
    } else if (code) say('題號未能識別，請重新輸入。')
  }
  window.addEventListener('hashchange', loadHash)
  if (location.hash) loadHash()
  if (!s.w) {
    const req = new URLSearchParams(location.search)
    const selected = req.get('week') === '2' && req.get('structure') === 'p5c'
    switchTo(selected ? { mode: 'build', id: 'p5c' } : initial.build)
  }
}
try {
  main()
} catch (err) {
  console.error(err)
  $('#app').innerHTML =
    '<div class="loading"><h1>未能開啟分子模型</h1><p>請使用較新版本的瀏覽器開啟完整的 HTML 檔案。</p></div>'
}
