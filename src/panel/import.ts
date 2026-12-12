import { FileInput, FolderOpen, Plus } from 'lucide'
import { CueError } from '../core/bridge.ts'
import {
  previewClips,
  readClipFile,
  InvalidClipFile,
  type IncomingClip,
} from '../core/clip-file.ts'
import { deleteClips, importClips } from '../core/storage.ts'
import type { Clip } from '../core/text.ts'
import { button, el, type Label } from '../ui/dom.ts'
import { dialog, notice } from '../ui/page.ts'

// Only the domains of new clips are shown. Keep imported addresses inert.
function sources(items: IncomingClip[], t: Label) {
  const sites = [...new Set(items.map((x) => new URL(x.url).hostname))]
  if (sites.length <= 2) return el('bdi', 'small quiet', sites.join(', '))
  const list = el('ul', '', ...sites.map((host) => el('li', '', el('bdi', '', host))))
  list.tabIndex = 0
  const label = t(`All ${sites.length} source sites`, `全部 ${sites.length} 个来源网站`)
  list.setAttribute('aria-label', label)
  return el('details', 'source-sites', el('summary', '', label), list)
}

// Files stay in this extension page. A preview never writes or follows a link.
export function importButton(t: Label, current: () => Clip[]) {
  const trigger = button(t('Import', '导入'), open, FileInput, 'restore-file quiet')
  trigger.title = t('Import a SelectCue JSON export', '导入 SelectCue 的 JSON 导出文件')
  const failed = t('Could not update Clips. Please try again.', '无法更新暂存夹，请重试。')
  const duplicate = t('All clips are already here.', '文件里的片段都已存在。')
  function open() {
    const picker = el('input')
    picker.type = 'file'
    picker.accept = '.json,application/json'
    picker.hidden = true
    const choose = button(
      t('Choose JSON file', '选择 JSON 文件'),
      () => picker.click(),
      FolderOpen,
      'soft choose',
    )
    const summary = el('div', 'import-preview')
    // Announce the counts without reading the entire list of domains aloud.
    const counts = el('div')
    counts.setAttribute('role', 'status')
    summary.append(counts)
    const apply = button(
      t('Add clips', '添加片段'),
      (e) => void save(e.detail === 0),
      Plus,
      'primary',
    )
    apply.disabled = true
    let pending: IncomingClip[] = []
    let saving = false
    const d = dialog(
      t('Import clips', '导入片段'),
      t,
      el(
        'p',
        '',
        t(
          'Choose a JSON file exported from SelectCue. Files stay on this device. Existing clips are kept.',
          '请选择由 SelectCue 导出的 JSON 文件。文件只在本机读取，已有片段会保留。',
        ),
      ),
      picker,
      choose,
      summary,
      el(
        'div',
        'line',
        button(t('Cancel', '取消'), () => d.close(), undefined, 'quiet cancel'),
        apply,
      ),
    )
    d.classList.add('import-dialog')
    d.addEventListener('cancel', (event) => {
      if (saving) event.preventDefault()
    })
    function pendingWrite(active: boolean) {
      saving = active
      d.setAttribute('aria-busy', String(active))
      for (const control of d.querySelectorAll('button'))
        control.disabled = active || control === apply
    }
    choose.focus()
    picker.addEventListener('change', async () => {
      const file = picker.files?.[0]
      if (!file) return
      picker.value = ''
      pending = []
      choose.disabled = true
      apply.disabled = true
      summary.replaceChildren(counts)
      counts.replaceChildren(t('Checking file…', '正在检查文件…'))
      try {
        const rows = await readClipFile(file)
        if (!d.open) return
        const { additions, duplicates, available } = previewClips(current(), rows)
        const filename = el('bdi', 'file-name', file.name)
        const total = additions.length
        const text = !total
          ? duplicate
          : total > available
            ? t(
                `Only ${available} spaces left. Choose a smaller export.`,
                `还可添加 ${available} 条，请选择条目更少的文件。`,
              )
            : t(
                `${total} new · ${duplicates} ${duplicates === 1 ? 'duplicate' : 'duplicates'}`,
                `新增 ${total} 条，跳过重复 ${duplicates} 条。`,
              )
        counts.replaceChildren(filename, el('div', '', text))
        if (total && total <= available) {
          pending = additions
          summary.append(sources(pending, t))
          apply.disabled = false
        }
      } catch (error) {
        counts.replaceChildren(
          el(
            'span',
            'danger',
            error instanceof InvalidClipFile && error.message === 'size'
              ? t('Choose an export up to 8 MiB.', '请选择不超过 8 MiB 的文件。')
              : t(
                  'Invalid or empty export. Choose an original SelectCue JSON file.',
                  '文件无效或内容为空，请重新选择 SelectCue 导出的 JSON 文件。',
                ),
          ),
        )
      } finally {
        choose.disabled = false
        if (d.open) choose.focus()
      }
    })
    async function save(keyboard: boolean) {
      if (apply.disabled || !pending.length) return
      pendingWrite(true)
      try {
        const ids = await importClips(pending)
        d.close()
        if (!ids.length) return notice(duplicate)
        const undo = button(t('Undo', '撤销'), async () => {
          undo.disabled = true
          try {
            await deleteClips(ids)
            notice(t('Import undone', '已撤销导入'))
            trigger.focus({ preventScroll: true })
          } catch {
            notice(failed, undefined, true)
          }
        })
        notice(t(`Added · ${ids.length}`, `已添加 ${ids.length} 条`), undo, false, () =>
          trigger.focus({ preventScroll: true }),
        )
        if (keyboard) undo.focus({ preventScroll: true })
      } catch (error) {
        const msg =
          error instanceof CueError && error.message === 'full'
            ? t('Not enough clip storage. Nothing was added.', '暂存空间不足，未添加任何片段。')
            : failed
        if (!d.open) return notice(msg, undefined, true)
        summary.replaceChildren(el('span', 'danger', msg))
        pendingWrite(false)
        choose.focus()
      }
    }
  }
  return trigger
}
