import { $, $$, button as btn, esc, svg, sheet, copyValue, say } from './ui.js'
import { lessonCode, decodeLesson, titleFor, promptFor, heatSpec, session, courseNames } from './lessons.js'
import { lessonLink, matrix } from './invite.js'
import { insertFigure } from './figures.js'
import { parseBatch, review } from './review.js'

const sequence = [
  ['B01S', '建立五碳烷烴模型'],
  ['H01F', '25°C 預測物態'],
  ['B02T', '挑戰五款己烷'],
  ['M03C', '轉動單鍵'],
  ['M04D', '雙鍵兩邊'],
  ['M05E', '鏡中模型'],
]
export function presentSpec(s) {
  return s.mode === 'heat' && !s.lock ? heatSpec(s.w.bath.key, s.w.temp) : s.w.spec
}
function project(work) {
  const code = work.code,
    link = lessonLink(location.href, code)
  const q = promptFor(work.spec)
  const side = link
    ? '<canvas id="qr" aria-label="掃描開啟課題"></canvas><p>掃描加入，或輸入題號</p>'
    : '<div class="localIcon">' +
      svg('GraduationCap', 77) +
      '</div><p>先打開同一份網頁<br>按「課堂挑戰」輸入題號</p>'
  sheet(
    '投影題目　·　' + titleFor(work.spec),
    `<div class="assignment"><div><span>DD365　/　同一個分子？</span><h3>${q}</h3><div class="models"></div></div>
  <div class="join"><p>題號</p><strong>${code}</strong>${side}</div></div>`,
    {
      cls: 'projector',
      foot:
        (link ? btn('copy', '複製連結', 'Copy', 'light') : btn('copy', '複製題號', 'Copy', 'light')) +
        btn('dismiss', '進入題目', 'ArrowRight', 'primary'),
      bind(d) {
        insertFigure($('.models', d), work, { height: 751, alt: q })
        if (link) {
          const c = $('#qr', d),
            m = matrix(link),
            size = Math.ceil(700 / m.count)
          c.width = c.height = size * m.count
          const g = c.getContext('2d')
          g.fillStyle = 'white'
          g.fillRect(0, 0, c.width, c.height)
          g.fillStyle = '#082d38'
          for (let x = 0; x < m.count; x++)
            for (let y = 0; y < m.count; y++) if (m.dark(x, y)) g.fillRect(x * size, y * size, size, size)
        }
        const copy = $('[data-act=copy]', d)
        copy.onclick = async () => {
          let t = $('input', d)
          if (!t) {
            t = document.createElement('input')
            t.className = 'sr'
            t.readOnly = true
            t.setAttribute('aria-label', '複製用')
            t.value = link || code
            $('.join', d).append(t)
          }
          $('span', copy).textContent = (await copyValue(t, t.value)) ? '已複製' : '請手動複製'
        }
      },
    },
  )
}
function classroom(s, go, load) {
  let choice = presentSpec(s)
  const current = lessonCode(choice)
  const list = sequence
    .map(
      ([code, title]) =>
        `<button type="button" data-task="${code}" class="shortcut"><b>${code}</b>${title}</button>`,
    )
    .join('')
  const host = !!lessonLink(location.href, current)
  sheet(
    '課堂挑戰',
    `
   <label class="field" for="enter">學生　·　輸入教師提供的題號</label>
   <form class="editor" id="lessonJoin"><input id="enter" maxlength="24" autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="characters" placeholder="例如 B01S"><button type="submit" class="primary">開始 ${svg('ArrowRight', 17)}</button></form>
   <p role="alert" class="error" hidden></p>
   <div class="teacher"><div class="inline"><h3>教師　·　選題投影</h3>${btn('current', '使用目前題目', 'RotateCcw', 'text')}</div>
   <div class="shortcuts">${list}</div>
   <div class="choiceBox"></div>
   <p class="note">${host ? '投影時會顯示題號和網頁 QR 碼。' : '離線使用時，先將網頁派發給學生，再投影題號。'} 同一題號會開啟同一組模型。學生匯出紀錄後，經學校慣用平台交回。</p></div>
   <input id="files" type="file" multiple accept=".json,application/json" hidden><p role="alert" class="error fileError" hidden></p>
   <p class="note">${svg('Lock', 14)} 關閉頁面後，進度便會清除。檔案只在瀏覽器中處理。</p>`,
    {
      cls: 'classDialog',
      foot:
        btn('openWork', '接續作答', 'FolderOpen', 'light') +
        btn('classReview', '匯入全班紀錄', 'ChartNoAxesColumn', 'primary'),
      bind(d) {
        const input = $('#enter', d),
          box = $('.choiceBox', d),
          error = $('.error', d),
          files = $('#files', d),
          why = $('.fileError', d)
        const show = (node, message) => {
          node.textContent = message
          node.hidden = false
          node.scrollIntoView({ block: 'nearest' })
        }
        const run = (spec, showBoard = false) => {
          d.close()
          go(spec)
          if (showBoard) project(session(spec))
        }
        $('#lessonJoin', d).onsubmit = (e) => {
          e.preventDefault()
          const task = decodeLesson(input.value)
          if (task) return run(task)
          show(error, '找不到這個題號。請逐一核對字母和數字。')
          input.focus()
        }
        input.oninput = () => {
          error.hidden = true
        }
        function render() {
          const code = lessonCode(choice)
          for (const b of $$('[data-task]', d))
            b.setAttribute('aria-pressed', String(code === b.dataset.task))
          box.innerHTML = `<div><b>${code}　${courseNames[choice.mode]}</b><small>${titleFor(choice)}</small></div>${btn('project', '投影', 'Presentation', 'primary')}`
          $('[data-act=project]', box).onclick = () => run(choice, true)
        }
        render()
        $('[data-act=current]', d).onclick = () => {
          choice = decodeLesson(current)
          render()
        }
        for (const task of $$('[data-task]', d))
          task.onclick = () => {
            choice = decodeLesson(task.dataset.task)
            render()
          }
        for (const [act, multiple] of [
          ['openWork', false],
          ['classReview', true],
        ]) {
          $('[data-act=' + act + ']', d).onclick = () => {
            why.hidden = true
            files.multiple = multiple
            files.value = ''
            files.click()
          }
        }
        files.onchange = async () => {
          if (!files.files.length) return
          try {
            const many = files.multiple,
              batch = await parseBatch([...files.files])
            if (!d.open) return
            d.close()
            if (many) review(batch)
            else load(batch.valid[0])
          } catch (e) {
            show(why, e.message)
          }
        }
      },
    },
  )
}
export function teaching({ s, switchTo, recent }) {
  const go = (spec, loaded = null) => {
    if (location.hash && location.hash.slice(1) !== lessonCode(spec)) stripHash()
    switchTo(spec, { lock: true, restart: true, loaded })
  }
  function load(w) {
    const brief =
      w.spec.mode === 'build'
        ? '有 ' + w.steps.length + ' 步，已收集 ' + w.ids.length + ' 款。'
        : '開啟後可以重溫已提交的判斷和證據。'
    const d = sheet(
      '開啟紀錄　·　' + w.code,
      '<h3>' +
        esc(titleFor(w.spec)) +
        '</h3><p>' +
        brief +
        '</p><p class="note">這會取代課堂模式中相同題號的進度。探索模式的紀錄會保留。</p>',
      { foot: btn('dismiss', '取消', '', 'light') + btn('restore', '開啟紀錄', 'FolderOpen', 'primary') },
    )
    $('[data-act=restore]', d).onclick = () => {
      d.close()
      go(w.spec, w)
      say('已按原題核對紀錄。')
    }
  }
  function stripHash() {
    if (location.hash)
      try {
        history.replaceState(null, '', location.href.split('#')[0])
      } catch {}
  }
  return {
    challenge: () => classroom(s, go, load),
    quizNow: () => go(presentSpec(s)),
    leave: () => {
      stripHash()
      switchTo(recent[s.mode], { lock: false })
    },
  }
}
