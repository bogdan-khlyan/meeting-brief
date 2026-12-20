import { CalendarDays, UserRound } from 'lucide-react'
import type { Brief } from '@/api/brief/types'

import { CopyButton } from '@/ui/CopyButton/CopyButton'

import styles from './BriefResult.module.scss'

export function formatTasks(tasks: Brief['tasks']): string {
  return tasks
    .map(({ title, owner, deadline }, index) => {
      const details = [title, owner, deadline].filter(Boolean).join(' — ')

      return `${index + 1}. ${details}`
    })
    .join('\n')
}

export function BriefResult({ data }: { data: Brief }) {
  const { summary, tasks } = data
  const hasTasks = tasks.length > 0

  return (
    <div className={styles.output}>
      <div className="row">
        <h3>Краткое резюме</h3>
        <CopyButton value={summary} />
      </div>

      <p>{summary}</p>

      <div className="row">
        <h3>Задачи · {tasks.length}</h3>
        {hasTasks && <CopyButton value={formatTasks(tasks)} />}
      </div>

      {!hasTasks && <p>Задачи не обсуждались.</p>}
      <ol>
        {tasks.map((task, i) => (
          <li key={`${i}-${task.title}`}>
            <span aria-hidden="true" className={styles.number}>
              {i + 1}
            </span>
            <strong>{task.title}</strong>
            <div className={styles.meta}>
              <span>
                <UserRound />
                {task.owner || 'Не назначен'}
              </span>
              <span>
                <CalendarDays />
                {task.deadline || 'Без срока'}
              </span>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
