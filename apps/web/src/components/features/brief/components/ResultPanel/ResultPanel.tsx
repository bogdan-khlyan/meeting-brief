import { ArrowLeft, ClipboardList, Check } from 'lucide-react'

import { CopyButton } from '@/ui/CopyButton/CopyButton'
import { Button } from '@/ui/Button/Button'
import { Panel } from '@/ui/Panel/Panel'
import { Spinner } from '@/ui/Spinner/Spinner'
import type { BriefState } from '../../hooks/useBrief'
import { demoBrief } from '../../demo'
import { BriefResult, formatTasks } from '../BriefResult/BriefResult'
import { BriefErrorState } from '../BriefErrorState/BriefErrorState'

import styles from './ResultPanel.module.scss'

type Props = {
  state: BriefState
  retry: () => void
  canSubmit: boolean
  retryLabel?: string
  setShowDemo: (show: boolean) => void
}

export function ResultPanel({ state, setShowDemo, retry, retryLabel, canSubmit }: Props) {
  const demo = state.status === 'demo' || state.status === 'preview'
  const brief = state.status === 'success' ? state.data : demo && demoBrief
  const fullText =
    brief &&
    [
      'Краткое резюме',
      brief.summary,
      '',
      'Задачи',
      formatTasks(brief.tasks) || 'Задачи не обсуждались.',
    ].join('\n')

  const action =
    state.status === 'preview' ? (
      <Button onClick={() => setShowDemo(false)}>
        <ArrowLeft /> Назад
      </Button>
    ) : (
      fullText && <CopyButton label="Копировать всё" value={fullText} />
    )

  return (
    <Panel
      data-panel="result"
      aria-live={brief ? 'polite' : 'off'}
      className={styles.result}
      title={
        <>
          {brief ? <Check /> : <ClipboardList />}
          {demo ? 'Демопример' : 'Результат'}
        </>
      }
      action={action}
    >
      {brief && <BriefResult data={brief} />}
      {state.status === 'error' && (
        <BriefErrorState
          failure={state.failure}
          retryLabel={retryLabel}
          retry={retry}
          canSubmit={canSubmit}
          previewDemo={() => setShowDemo(true)}
        />
      )}
      {state.status === 'loading' && (
        <div className={styles.empty} role="status">
          <Spinner />
          <h3>Анализируем встречу</h3>
          <p>Выделяем главное и проверяем задачи…</p>
        </div>
      )}
      {state.status === 'idle' && (
        <div className={styles.empty}>
          <div className={styles.art} aria-hidden="true" />
          <h3>Здесь появятся итоги</h3>
          <p>
            Добавьте расшифровку и нажмите
            <br />
            «Сформировать итоги»
          </p>
        </div>
      )}
    </Panel>
  )
}
