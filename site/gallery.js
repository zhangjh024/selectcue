// All five images are screenshots of the installed Chrome extension.
// No content from a visitor's selections is read by this page.
const figure = document.querySelector('.gallery')
const controls = Array.from(figure.querySelectorAll('.switches button'))
const picture = figure.querySelector('.picture')
const caption = figure.querySelector('figcaption')
const dialog = figure.querySelector('dialog')
const close = dialog.querySelector('button')
const images = figure.querySelectorAll('img')
let current = 0
function show(index) {
  current = index
  const { src, alt, hint } = controls[index].dataset
  for (const [i, b] of controls.entries()) b.setAttribute('aria-pressed', String(i === index))
  for (const img of images) {
    img.alt = alt
    img.src = src
  }
  caption.textContent = hint
}
function move(event) {
  const i = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
  if (!i) return
  event.preventDefault()
  show((current + i + controls.length) % controls.length)
  if (!dialog.open) controls[current].focus()
}
controls.forEach((b, i) => {
  b.addEventListener('click', () => show(i))
  b.addEventListener('keydown', move)
})
picture.addEventListener('click', () => dialog.showModal())
dialog.addEventListener('keydown', move)
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) dialog.close()
})
close.addEventListener('click', () => dialog.close())
dialog.addEventListener('close', () => picture.focus({ preventScroll: true }))
