import { useRef, useState } from 'react'
import { FileText, Trash2, ClipboardPaste, BookOpen, ArrowRight } from 'lucide-react'
import { MAX_TRANSCRIPT_LENGTH } from '@/api/brief/constants'

import { demoTranscript } from '../../demo'

import { Button } from '@/ui/Button/Button'
import { Panel } from '@/ui/Panel/Panel'
import { Spinner } from '@/ui/Spinner/Spinner'

import styles from './TranscriptEditor.module.scss'

type Props = {
  text: string
  edit: (value: string) => void
  submit: () => void
  loading: boolean
  canSubmit: boolean
  tooLong: boolean
  isDemo: boolean
  hasResult: boolean
}

export function TranscriptEditor({
  text,
  edit,
  submit,
  loading,
  canSubmit,
  tooLong,
  isDemo,
  hasResult,
}: Props) {
  const editor = useRef<HTMLTextAreaElement>(null)
  const [pasteHint, setPasteHint] = useState('')

  const invalid = tooLong || Boolean(text && !text.trim())

  async function paste() {
    setPasteHint('')
    try {
      const value = await navigator.clipboard.readText()
      if (editor.current?.value) {
        return
      }

      if (value.trim()) {
        edit(value)
        return
      }
      setPasteHint('В буфере нет текста')
    } catch {
      setPasteHint('Удерживайте поле и выберите «Вставить»')
    }
    editor.current?.focus()
  }

  function hint() {
    if (tooLong) {
      return 'Сократите текст'
    }

    if (isDemo) {
      return 'Готовый демопример'
    }

    if (text && !text.trim()) {
      return 'Введите текст'
    }
  }

  function submitLabel() {
    if (loading) {
      return (
        <>
          <Spinner /> Обрабатываем…
        </>
      )
    }

    if (hasResult) {
      return (
        <>
          <span className={styles.mobileLabel}>Показать итоги</span>
          <span className={styles.desktopLabel}>Сформировать заново</span>
          <ArrowRight />
        </>
      )
    }

    return (
      <>
        Сформировать итоги <ArrowRight />
      </>
    )
  }

  const action = text ? (
    <Button
      disabled={loading}
      onClick={() => {
        edit('')
        editor.current?.focus()
      }}
    >
      <Trash2 />
      Очистить
    </Button>
  ) : (
    <Button
      variant="soft"
      onClick={() => {
        setPasteHint('')
        edit(demoTranscript)
      }}
    >
      <BookOpen />
      Пример встречи
    </Button>
  )

  return (
    <Panel
      data-panel="editor"
      className={styles.editor}
      title={
        <>
          <FileText />
          Расшифровка
        </>
      }
      action={action}
    >
      <div className={styles.field}>
        <textarea
          ref={editor}
          aria-label="Текст расшифровки"
          placeholder="Вставьте текст встречи сюда…"
          value={text}
          readOnly={loading}
          aria-invalid={invalid}
          onChange={(e) => {
            setPasteHint('')
            edit(e.target.value)
          }}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              void submit()
            }
          }}
        />

        {!text && (
          <div className={styles.paste}>
            <div className={styles.art} />
            <Button onClick={paste}>
              <ClipboardPaste /> Вставить из буфера
            </Button>
            <span>или введите текст вручную</span>
          </div>
        )}
      </div>
      <div className={styles.controls}>
        {pasteHint && (
          <p role="status" className={styles.hint}>
            {pasteHint}
          </p>
        )}
        <div className={`${styles.count} ${invalid ? styles.bad : ''}`}>
          <span>
            {text.length.toLocaleString('ru-RU')} /{' '}
            {MAX_TRANSCRIPT_LENGTH.toLocaleString('ru-RU')}
          </span>
          {hint()}
        </div>

        <Button
          variant="primary"
          className={styles.submit}
          disabled={!canSubmit}
          onClick={submit}
        >
          {submitLabel()}
        </Button>
      </div>
    </Panel>
  )
}
