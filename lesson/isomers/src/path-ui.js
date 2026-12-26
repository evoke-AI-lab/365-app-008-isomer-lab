import { $, esc, sheet, button as btn } from './ui.js'
import { carbonPath, chainStudy, bentGrid, pathInfo, pairEqual } from './chain.js'
import { fitCanvas, drawMini } from './diagram.js'
import { layout3, draw3, studio, pick } from './render.js'
import { rawXYZ, startPose, qmul, roll, norm } from './space.js'
import { tag } from './scenes.js'
function results(r, study, path, labels) {
  if (!path.length)
    return '<h3>從哪裏開始數？</h3><p>先按一個碳原子作起點，再按另一個作終點。沿 C–C 鍵移動時可以轉彎，每個碳原子最多經過一次。</p>'
  if (path.length === 1)
    return '<h3>由 ' + labels[path[0]] + ' 出發</h3><p>再選一個碳原子作終點。哪個終點能讓你經過最多碳原子？</p>'
  const q = pathInfo(r, study, path)
  const prefix = path.map((k) => labels[k]).join(' → ')
  const route = '<div class="trail">' + prefix + '</div>'
  if (!q.longest) {
    const longer = [path[0], path.at(-1)].find((i) => r.adj[i].some(([j]) => !path.includes(j)))
    const hint =
      longer === undefined
        ? '兩端均為末端。試從分支點轉往另一條較長的支鏈。'
        : '觀察 ' + labels[longer] + ' 附近。碳鏈還可向外延伸，試選另一個終點。'
    return route + '<h3>有 ' + path.length + ' 個碳原子，還可延長</h3><p>' + hint + '</p>'
  }
  const name = esc(r.cn) + '　·　' + esc(r.en)

  if (!q.best)
    return (
      route +
      '<h3>長度正確，還有其他選擇</h3><p>這條碳鏈有 ' +
      path.length +
      ' 個碳原子，伸出 ' +
      q.spots.length +
      ' 條支鏈。試選另一條長度相同、但分支較多的碳鏈作主鏈。</p>'
    )
  const number = study.longest.length
  const both = q.spots.join(',') === q.rev.join(',')
  const orientation =
    q.spots.length === 0
      ? '所有碳原子都在同一條鏈上，沒有支鏈。'
      : both
        ? '從兩端開始數，分支位號均為 ' + q.spots.join(',') + '。'
        : '由 ' +
          labels[path[0]] +
          ' 開始數，分支位號是 ' +
          q.spots.join(',') +
          '。由 ' +
          labels[path.at(-1)] +
          ' 開始數則是 ' +
          q.rev.join(',') +
          '。比較兩組位號，選擇在第一個相異位置數值較小的一組。'
  return (
    route +
    '<h3>最長有 ' +
    path.length +
    ' 個碳原子' +
    (q.reverse ? '，試從另一端數起' : '，已找出最長碳鏈！') +
    '</h3><p>' +
    orientation +
    '</p><p class="note">' +
    name +
    '<br>圖中有 ' +
    number +
    ' 條等長的最長碳鏈，正反方向只計一次。' +
    (study.best.length !== number ? '當中 ' + study.best.length + ' 條有最多分支。' : '') +
    '</p>'
  )
}
export function pathExercise(r) {
  const study = chainStudy(r)
  let q = startPose(r),
    path = [],
    variant = 0,
    dots = bentGrid(r),
    points = [],
    observer
  sheet(
    '找出最長碳鏈　·　' + r.f,
    `<div class="paths">
  <div class="carbonView"><canvas id="carbon" tabindex="0" aria-label="碳骨架。拖動或用方向鍵旋轉，在結構式上選擇起點和終點。"></canvas><div>碳骨架　·　拖動以轉換角度</div></div>
  <div class="pathBoard"><canvas id="chainDrawing" aria-hidden="true"></canvas><div class="spots pathSpots"></div></div>
 </div><div class="chainResult" aria-live="polite"></div>
 <div class="inline chainFoot"><p class="note">字母只供辨認位置，並非命名位號。</p>${btn('redraw', '更換畫法', 'Shuffle', 'text')}</div>`,
    {
      cls: 'wide chainSheet',
      foot:
        btn('pathReset', '重新選擇', 'RotateCcw', 'light') + btn('pathBest', '查看最長路線', 'Route', 'primary'),
      close: () => observer?.disconnect(),
      bind(d) {
        const c = $('#carbon', d),
          flat = $('#chainDrawing', d),
          spots = $('.pathSpots', d),
          res = $('.chainResult', d)
        const best = $('[data-act=pathBest]', d)
        const draw = (fast = false) => {
          const box = fitCanvas(c, fast ? 1 : 2)
          if (!box) return
          const { g, w, h } = box
          studio(g, w, h, { centred: true })
          const opts = {
            h: false,
            quality: fast ? 1 : 1.95,
            tones: Object.fromEntries(path.map((k, i) => [k, i ? 'aqua' : 'gold'])),
            bondTone: (i, j) => (path.includes(i) && path.includes(j) ? 'aqua' : null),
          }
          const pose = layout3(r, rawXYZ(r), q, opts)
          const pad = 17
          points = draw3(g, { x: pad, y: pad, w: w - 2 * pad, h: h - pad * 2 - 32 }, r, pose, opts).p
          for (const p of points.slice().sort((a, b) => a.d - b.d)) {
            const hue = path.includes(p.i) ? (p.i === path[0] ? '#8d4607' : '#00665c') : '#173c4e'
            tag(g, dots.labels[p.i], p.x, p.y, Math.min(15, Math.max(8, p.r * 0.54)), hue, '#fff')
          }
        }
        const choose = (i) => {
          path = path.length === 1 && path[0] !== i ? carbonPath(r, path[0], i) : [i]
          update()
        }
        const update = () => {
          const { labels, xy } = dots
          const focused = spots.contains(document.activeElement) ? document.activeElement.dataset.pos : null
          const fit = drawMini(flat, r, {
            raw: xy,
            badges: true,
            labels,
            max: 101,
            route: path,
            legal: path.slice(1),
            select: path[0] ?? -1,
            focus: path.at(-1),
          })
          if (!fit) return
          const children = fit.nodes.map((t) => {
            const b = document.createElement('button')
            b.dataset.pos = t.i
            b.setAttribute('aria-pressed', String(path.includes(t.i)))
            b.setAttribute(
              'aria-label',
              '碳 ' + labels[t.i] + '，連接 ' + r.adj[t.i].map(([k]) => labels[k]).join('、'),
            )
            const size = Math.min(fit.step * 0.82, Math.max(44, t.w + 10))
            Object.assign(b.style, {
              left: t.x + 'px',
              top: t.y + 'px',
              width: size + 'px',
              height: size * 0.83 + 'px',
            })
            b.onclick = () => choose(t.i)
            return b
          })
          spots.replaceChildren(...children)
          if (focused != null) children[+focused]?.focus({ preventScroll: true })
          res.innerHTML = results(r, study, path, labels)
          const info = pathInfo(r, study, path)
          const title = info.best
            ? info.reverse
              ? '調轉數'
              : study.best.length > 1
                ? '查看另一條'
                : '反方向數'
            : '查看最長路線'
          $('span', best).textContent = title
          best.setAttribute('aria-label', title)
          draw()
        }
        let drag
        c.onpointerdown = (e) => {
          if (drag || e.button !== 0) return
          c.setPointerCapture(e.pointerId)
          drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }
        }
        c.onpointermove = (e) => {
          if (!drag || e.pointerId !== drag.id) return
          const dx = e.clientX - drag.x,
            dy = e.clientY - drag.y
          q = norm(qmul(roll(dx * 0.012, dy * 0.012), q))
          drag.dx += Math.abs(dx)
          drag.dy += Math.abs(dy)
          drag.x = e.clientX
          drag.y = e.clientY
          draw(true)
        }
        c.onpointerup = (e) => {
          if (!drag || e.pointerId !== drag.id) return
          const i = pick(points, e.offsetX, e.offsetY)
          if (drag.dx + drag.dy < 7 && i >= 0) choose(i)
          else draw()
          drag = null
        }
        c.onlostpointercapture = () => {
          drag = null
          draw()
        }
        c.onkeydown = (e) => {
          if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home'].includes(e.key)) return
          e.preventDefault()
          q =
            e.key === 'Home'
              ? startPose(r)
              : norm(
                  qmul(
                    roll(
                      0.21 * ((e.key === 'ArrowRight') - (e.key === 'ArrowLeft')),
                      0.21 * ((e.key === 'ArrowDown') - (e.key === 'ArrowUp')),
                    ),
                    q,
                  ),
                )
          draw()
        }
        $('[data-act=redraw]', d).onclick = () => {
          dots = bentGrid(r, ++variant)
          path = []
          q = startPose(r)
          update()
        }
        $('[data-act=pathReset]', d).onclick = () => {
          path = []
          update()
        }
        best.onclick = () => {
          const i = study.best.findIndex((t) => pairEqual(t, path))
          if (i < 0) path = study.best[0]
          else if (study.best.length === 1 || pathInfo(r, study, path).reverse) path = path.slice().reverse()
          else path = study.best[(i + 1) % study.best.length]
          update()
        }
        update()
        observer = new ResizeObserver(update)
        observer.observe($('.paths', d))
      },
    },
  )
}
