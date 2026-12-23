// icons: ArrowLeftRight ArrowRight ArrowUpRight Atom Blend BookOpen Boxes ChartNoAxesColumn CheckCheck ChevronRight CircleCheck CircleHelp Copy Download Droplets FileJson FileSpreadsheet Focus FolderOpen GraduationCap History Image Info Library LibraryBig Lightbulb ListChecks Lock Pause Play Presentation Printer Rotate3d RotateCcw Route Save Search Shuffle Snowflake Thermometer Undo2 Waves Wind X
export const $ = (s, e = document) => e.querySelector(s),
  $$ = (s, e = document) => Array.from(e.querySelectorAll(s))
export const esc = (s) =>
  String(s ?? '').replace(
    /[<>"'&]/g,
    (c) => ({ '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '&': '&amp;' })[c],
  )
const icons = __ICONS__
export function svg(name, n = 18) {
  if (!icons[name]) throw Error(name)
  return `<svg class="ic" width="${n}" height="${n}" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`
}
export const brand = __BRAND__
export function button(action, text, icon = '', cls = '', attr = '') {
  const square = cls.split(' ').includes('square')
  return `<button type="button" class="${cls}" data-act="${action}" aria-label="${esc(text)}" ${square ? 'title="' + esc(text) + '"' : ''} ${attr}>${icon ? svg(icon) : ''}${square ? '' : '<span>' + esc(text) + '</span>'}</button>`
}
export function sheet(title, body, { cls = '', foot = '', bind, close } = {}) {
  const d = document.createElement('dialog')
  d.className = cls
  d.setAttribute('aria-label', title)
  d.innerHTML = `<header><h2>${esc(title)}</h2>${button('dismiss', '關閉', 'X', 'square plain')}</header><div class="content">${body}</div>${foot ? '<footer>' + foot + '</footer>' : ''}`
  d.addEventListener(
    'close',
    () => {
      close?.()
      d.remove()
    },
    { once: true },
  )
  d.addEventListener('click', (e) => {
    if (e.target !== d) return
    const r = d.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close()
  })
  document.body.append(d)
  d.showModal()
  bind?.(d)
  const resize = new ResizeObserver(() => {
    if (d.open) for (const c of $$('canvas', d)) c.redrawDiagram?.()
  })
  resize.observe($('.content', d))
  d.addEventListener('close', () => resize.disconnect(), { once: true })
  return d
}
export function actions(handlers) {
  document.addEventListener('click', async (event) => {
    const b = event.target.closest?.('[data-act]')
    if (!b || b.disabled) return
    const key = b.dataset.act
    try {
      if (key === 'dismiss') b.closest('dialog')?.close()
      else if (Object.hasOwn(handlers, key)) await handlers[key](b, event)
    } catch (e) {
      console.error(e)
      say('操作未完成。請再試一次或用另一個瀏覽器。')
    }
  })
}
let timer
export function say(msg, duration = 3400) {
  const t = $('#notice')
  t.textContent = msg
  t.classList.add('show')
  clearTimeout(timer)
  timer = setTimeout(() => t.classList.remove('show'), duration)
}
export const safeFile = (s) => s.replace(/[/:\\*?"<>|]/g, '-')
export function download(filename, data, type) {
  const blob = data instanceof Blob ? data : new Blob([data], { type })
  const a = document.createElement('a')
  const link = URL.createObjectURL(blob)
  a.href = link
  a.download = safeFile(filename)
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(link), 60000)
}
export async function copyValue(q, txt) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(txt)
      return true
    } catch {}
  }
  if (!q.isConnected) return false
  q.classList.remove('sr')
  q.tabIndex = 0
  q.focus()
  q.select()
  try {
    return document.execCommand('copy')
  } catch {
    return false
  }
}
export const touchPoint = (e, el) => {
  const box = el.getBoundingClientRect()
  return [e.clientX - box.left, e.clientY - box.top]
}
