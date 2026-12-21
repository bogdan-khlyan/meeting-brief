import { useId, useRef } from 'react'
import { FileText, Trash2, BookOpen, ArrowRight } from 'lucide-react'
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
  blockedLabel?: string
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
  blockedLabel,
}: Props) {
  const editor = useRef<HTMLTextAreaElement>(null)
  const descriptionId = useId()
  const onlySpaces = text.length > 0 && !text.trim()
  const invalid = tooLong || onlySpaces

  function hint() {
    if (tooLong) {
      return 'Сократите текст'
    }

    if (isDemo) {
      return 'Готовый демопример'
    }

    if (onlySpaces) {
      return 'Введите текст'
    }
  }

  function submitLabel() {
    if (blockedLabel) {
      return blockedLabel
    }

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
    <Button variant="soft" onClick={() => edit(demoTranscript)}>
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
      <label className={styles.field}>
        <textarea
          ref={editor}
          aria-label="Текст расшифровки"
          aria-describedby={descriptionId}
          aria-invalid={invalid}
          placeholder="Вставьте или введите текст встречи…"
          value={text}
          readOnly={loading}
          onChange={(event) => edit(event.target.value)}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
              submit()
            }
          }}
        />

        <span className={styles.details} id={descriptionId}>
          <span aria-live="polite">{hint()}</span>
          <span className={styles.count}>
            {text.length.toLocaleString('ru-RU')} /{' '}
            {MAX_TRANSCRIPT_LENGTH.toLocaleString('ru-RU')}
          </span>
        </span>
      </label>

      <Button
        variant="primary"
        className={styles.submit}
        data-blocked={Boolean(blockedLabel)}
        disabled={!canSubmit}
        onClick={submit}
      >
        {submitLabel()}
      </Button>
    </Panel>
  )
}
