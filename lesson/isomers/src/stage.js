import { $, touchPoint } from './ui.js'
import { items } from './graph.js'
import { soloScene, duoScene, bathScene } from './scenes.js'
import { studio, pick } from './render.js'
import { fitCanvas } from './diagram.js'
import { startPose, qmul, norm, roll, clamp, ease } from './space.js'

export function stage(s, events) {
  const c = $('#model'),
    area = $('.scene')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let view = {},
    ref,
    cacheKey = '',
    grab = null,
    pinch,
    frame = 0,
    clock = 0
  let points = [],
    spin = false,
    anim,
    scheduled = 0
  const touches = new Map()
  let ticked = 0
  const dimensions = () => [c.clientWidth, c.clientHeight]
  function draw(fast = false) {
    const info = fitCanvas(c, fast ? 1 : Math.min(2, Math.max(1.35, devicePixelRatio)))
    if (!info) return
    const { g, w, h } = info
    const mobile = w < 580,
      compact = h < 480
    const form = compact ? 59 : 72,
      footer = compact ? 57 : 68
    const pad = mobile ? 10 : 22
    const opt = { mode: s.full ? 'full' : 'ball', h: s.h, quality: fast ? 0.91 : 1.98 }
    studio(g, w, h, { centred: true })
    if (s.mode === 'build') {
      const r = items[s.w.cursor]
      const top = compact ? 104 : w < 780 ? 130 : 121
      const box = { x: pad + 8, y: top, w: w - 2 * (pad + 8), h: h - top - footer - 6 }
      const legal = r.moves.filter((m) => m.mode === 'end' && m.from === s.pick).map((m) => m.to)
      const focus = s.tip !== null && s.tip?.mode === 'end' ? s.tip.to : -1
      const p = soloScene(g, box, r, view, {
        ...opt,
        select: s.pick,
        valid: legal,
        focus,
        hint: s.tip != null,
        mark: true,
        zoom: view.zoom * (0.86 + 0.14 * view.pop),
        clip: { x: 0, y: 0, w, h },
        bondTone: (i, j) =>
          s.edit === 'double' && r.b.some((t) => t[0] === i && t[1] === j && t[2] === 2) ? 'gold' : null,
      })
      points = p.p
    } else if (s.mode === 'compare') {
      duoScene(g, { x: pad, y: form + 1, w: w - 2 * pad, h: h - form - footer - 5 }, s.w.pair, view, {
        ...opt,
        zoom: view.zoom,
        reveal: s.w.revealed,
      })
    } else {
      const hide = s.lock && !s.w.revealed
      bathScene(g, { x: pad, y: form + 2, w: w - pad * 2, h: h - footer - form }, s.w, view, { ...opt, hide })
    }
  }
  const running = () => spin || (s.mode === 'heat' && (!s.lock || s.w.revealed) && s.particles)
  function tick(now) {
    frame = 0
    const dt = Math.min(0.055, (now - clock) / 1000 || 0.016)
    clock = now
    const go = running()
    if (spin && !touches.size) {
      const q = roll(dt * 0.48, 0)
      if (s.mode === 'build') view.q = norm(qmul(q, view.q))
      else if (s.mode === 'compare') {
        view.qa = norm(qmul(q, view.qa))
        view.qb = norm(qmul(q, view.qb))
      } else view.angle += dt * 0.36
    }
    if (s.mode === 'heat' && go) view.time += dt
    if (anim) {
      const pct = clamp((now - anim.start) / anim.length, 0, 1)
      if (anim.type === 'join') {
        view.align = pct
        events.meter(pct)
      } else view.pop = ease(pct)
      if (pct === 1) anim = null
    }
    if (!go || now - ticked > (s.mode === 'heat' ? 44 : 20) || anim) {
      draw(!!anim || go)
      ticked = now
    }
    if (go || anim) animate()
  }
  function animate() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(tick)
  }
  function halt() {
    cancelAnimationFrame(frame)
    frame = 0
  }
  function spinSet(next) {
    spin = next
    const b = $('[data-act="spin"]')
    if (b) b.setAttribute('aria-pressed', String(spin))
    if (spin) animate()
    else {
      halt()
      draw()
      if (running() || anim) animate()
    }
  }
  function finish() {
    if (anim?.type === 'join') {
      view.align = 1
      events.meter(1)
    }
    view.pop = 1
    anim = null
  }
  function reset(pop = false) {
    halt()
    anim = null
    spin = false
    view = { pop: 1, zoom: 1, angle: 0, time: 1.23 }
    if (s.mode === 'build') {
      view.q = startPose(items[s.w.cursor])
      if (pop && !reduced.matches) {
        view.pop = 0
        anim = { start: performance.now(), length: 320, type: 'pop' }
      }
    } else if (s.mode === 'compare') {
      view.qa = s.w.pair.qa
      view.qb = s.w.pair.qb
      view.align = 0
      view.torsion = 120
      events.meter(0)
    }
    spinSet(false)
  }
  function refresh(pop = false) {
    const key = s.mode === 'build' ? s.w.cursor : s.mode
    if (ref !== s.w || cacheKey !== key) {
      ref = s.w
      cacheKey = key
      reset(pop)
    } else {
      draw()
      $('[data-act="spin"]')?.setAttribute('aria-pressed', String(spin))
      if (anim || running()) animate()
    }
  }
  function rotate(dx, dy, side = 0) {
    const q = roll(dx, dy)
    if (s.mode === 'build') view.q = norm(qmul(q, view.q))
    else if (s.mode === 'compare') {
      if (side === 0 || view.align > 0) view.qa = norm(qmul(q, view.qa))
      if (side === 1 || view.align > 0) view.qb = norm(qmul(q, view.qb))
    } else view.angle += dx
  }
  function zoom(factor) {
    if (s.mode === 'heat') return
    view.zoom = clamp(view.zoom * factor, 0.62, 1.82)
  }
  function gap() {
    const a = Array.from(touches.values())
    return Math.max(2, Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]))
  }
  function queueDraw() {
    if (!scheduled)
      scheduled = requestAnimationFrame(() => {
        scheduled = 0
        draw(!!touches.size)
      })
  }
  c.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || touches.size > 1) return
    finish()
    spinSet(false)
    c.setPointerCapture(e.pointerId)
    const [x, y] = touchPoint(e, c)
    touches.set(e.pointerId, [x, y])
    if (touches.size === 2) {
      grab = null
      pinch = gap()
      return
    }
    grab = { x, y, ox: x, oy: y, side: +(x > c.clientWidth / 2), moved: false }
  })
  c.addEventListener('pointermove', (e) => {
    if (!touches.has(e.pointerId)) return
    const [x, y] = touchPoint(e, c)
    touches.set(e.pointerId, [x, y])
    if (touches.size === 2) {
      const d = gap()
      zoom(d / pinch)
      pinch = d
      queueDraw()
      return
    }
    if (!grab) return
    if (!grab.moved && Math.hypot(x - grab.ox, y - grab.oy) < 4) return
    grab.moved = true
    const rate = 3.4 / Math.max(300, Math.min(...dimensions()))
    rotate((x - grab.x) * rate, (y - grab.y) * rate, grab.side)
    grab.x = x
    grab.y = y
    queueDraw()
  })
  function end(e) {
    if (!touches.delete(e.pointerId)) return
    const down = grab
    grab = null
    if (e.type === 'pointerup' && down && !down.moved && s.mode === 'build') {
      const r = items[s.w.cursor],
        i = pick(points, down.x, down.y)
      if (i !== -1) events.pick(i < r.a.length ? i : r.host[i - r.a.length])
    }
    queueDraw()
  }
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) c.addEventListener(name, end)
  c.addEventListener(
    'wheel',
    (e) => {
      if (s.mode === 'heat' || (!e.ctrlKey && !e.metaKey)) return
      e.preventDefault()
      zoom(Math.exp(-e.deltaY * 0.006))
      draw()
    },
    { passive: false },
  )
  c.addEventListener('keydown', (e) => {
    if (!['ArrowUp', 'ArrowLeft', 'ArrowRight', 'ArrowDown', 'Home', '+', '-', '='].includes(e.key)) return
    e.preventDefault()
    finish()
    if (e.key === 'Home') return reset()
    if (e.key.length === 1) zoom(e.key === '-' ? 0.86 : 1.16)
    else
      rotate(
        0.21 * ((e.key === 'ArrowRight') - (e.key === 'ArrowLeft')),
        0.21 * ((e.key === 'ArrowDown') - (e.key === 'ArrowUp')),
        +e.shiftKey,
      )
    draw()
  })
  new ResizeObserver(() => {
    if (ref) queueDraw()
  }).observe(area)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) halt()
    else if (running() || anim) animate()
  })
  return {
    refresh,
    draw,
    reset,
    spin: () => spinSet(!spin),
    get view() {
      return view
    },
    get active() {
      return spin
    },
    align(n) {
      finish()
      spinSet(false)
      view.align = n
      events.meter(n)
      draw()
    },
    play() {
      finish()
      spinSet(false)
      view.align = 0
      events.meter(0)
      if (reduced.matches) {
        view.align = 1
        events.meter(1)
        draw()
        return
      }
      anim = { type: 'join', length: s.w.pair.flex ? 2100 : 1500, start: performance.now() }
      animate()
    },
    stop: () => {
      finish()
      spinSet(false)
    },
  }
}
