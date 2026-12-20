import { ClipboardList, Check, AlertCircle, RotateCw } from 'lucide-react'

import type { BriefState } from '../../hooks/useBrief'
import { BriefResult, formatTasks } from '../BriefResult/BriefResult'

import { CopyButton } from '@/ui/CopyButton/CopyButton'
import { Button } from '@/ui/Button/Button'
import { Panel } from '@/ui/Panel/Panel'
import { Spinner } from '@/ui/Spinner/Spinner'

import styles from './ResultPanel.module.scss'

type Props = { state: BriefState; retry: () => void }

export function ResultPanel({ state, retry }: Props) {
  const brief = state.status === 'success' ? state.data : null
  const demo = state.status === 'success' && state.demo
  const fullText =
    brief &&
    [
      'Краткое резюме',
      brief.summary,
      '',
      'Задачи',
      formatTasks(brief.tasks) || 'Задачи не обсуждались.',
    ].join('\n')

  return (
    <Panel
      data-panel="result"
      aria-live="polite"
      className={styles.result}
      title={
        <>
          {brief ? <Check /> : <ClipboardList />}
          {demo ? 'Демопример' : 'Результат'}
        </>
      }
      action={fullText && <CopyButton label="Копировать всё" value={fullText} />}
    >
      {state.status === 'success' ? (
        <BriefResult data={state.data} />
      ) : (
        <div className={styles.empty}>
          <PanelMessage state={state} retry={retry} />
        </div>
      )}
    </Panel>
  )
}

function PanelMessage({
  state,
  retry,
}: {
  state: Exclude<BriefState, { status: 'success' }>
  retry: () => void
}) {
  switch (state.status) {
    case 'loading':
      return (
        <>
          <Spinner />
          <h3>Анализируем встречу</h3>
          <p>Выделяем главное и проверяем задачи…</p>
        </>
      )
    case 'error':
      return (
        <>
          <AlertCircle />
          <h3>Не удалось сформировать итоги</h3>
          <p>{state.message}</p>
          <Button variant="soft" onClick={retry}>
            <RotateCw />
            Повторить
          </Button>
        </>
      )
    case 'idle':
      return (
        <>
          <div className={styles.art} aria-hidden="true" />
          <h3>Здесь появятся итоги</h3>
          <p>
            Добавьте расшифровку и нажмите
            <br />
            «Сформировать итоги»
          </p>
        </>
      )
  }
}
