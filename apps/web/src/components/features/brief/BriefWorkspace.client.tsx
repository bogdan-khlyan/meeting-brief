'use client'

import { useState } from 'react'
import { FileText, ListChecks } from 'lucide-react'

import { useBrief } from './hooks/useBrief'
import { TranscriptEditor } from './components/TranscriptEditor/TranscriptEditor'
import { ResultPanel } from './components/ResultPanel/ResultPanel'

import styles from './BriefWorkspace.module.scss'

function isMobile() {
  return matchMedia('(max-width: 800px)').matches
}

export function BriefWorkspace() {
  const { result, editor, submit } = useBrief()
  const { state } = result
  const [view, setView] = useState<'editor' | 'result'>('editor')
  const hasResult = state.status === 'success' || state.status === 'demo'

  function show(next: 'editor' | 'result') {
    setView(next)
    if (isMobile()) {
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
  }

  function handleSubmit() {
    if (!editor.canSubmit) {
      return
    }

    show('result')
    if (!hasResult || !isMobile()) {
      void submit()
    }
  }

  return (
    <div className={styles.grid} data-view={state.status === 'idle' ? 'idle' : view}>
      {state.status !== 'idle' && (
        <nav className={styles.switcher} aria-label="Вид встречи">
          <button
            type="button"
            aria-pressed={view === 'editor'}
            onClick={() => show('editor')}
          >
            <FileText /> Расшифровка
          </button>
          <button
            type="button"
            aria-pressed={view === 'result'}
            onClick={() => show('result')}
          >
            <ListChecks /> Итоги
          </button>
        </nav>
      )}
      <TranscriptEditor {...editor} hasResult={hasResult} submit={handleSubmit} />
      <ResultPanel {...result} retry={handleSubmit} />
    </div>
  )
}
