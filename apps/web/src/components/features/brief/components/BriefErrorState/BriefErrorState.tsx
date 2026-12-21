import {
  BookOpen,
  CalendarClock,
  CircleAlert,
  Clock3,
  Hourglass,
  RotateCw,
  TimerReset,
} from 'lucide-react'

import type { BriefFailure } from '@/api/brief/types'
import { Button } from '@/ui/Button/Button'

import styles from './BriefErrorState.module.scss'

type Props = {
  failure: BriefFailure
  retryLabel?: string
  retry: () => void
  canSubmit: boolean
  previewDemo: () => void
}

function describeFailure(failure: BriefFailure, retryLabel?: string) {
  switch (failure.kind) {
    case 'minute':
    case 'daily':
      if (!retryLabel) {
        return {
          icon: TimerReset,
          title: 'Можно попробовать снова',
          message: 'Время ожидания закончилось. Проверьте текст и повторите запрос.',
        }
      }

      if (failure.kind === 'daily') {
        return {
          icon: CalendarClock,
          title: 'Дневной лимит исчерпан',
          message: `Лимит общий для всех пользователей. ${retryLabel} по вашему времени.`,
        }
      }

      return {
        icon: Clock3,
        title: 'Слишком много запросов',
        message:
          'Подождите немного. Пока идёт отсчёт, вы можете редактировать расшифровку.',
      }
    case 'busy':
      return {
        icon: Hourglass,
        title: 'Сервис сейчас занят',
        message: 'Сейчас обрабатываются другие встречи. Повторите запрос чуть позже.',
      }
    case 'timeout':
      return {
        icon: TimerReset,
        title: 'Обработка заняла слишком много времени',
        message:
          'Ваш текст остался в редакторе. Попробуйте ещё раз или сократите расшифровку.',
      }
    case 'technical':
      return {
        icon: CircleAlert,
        title: 'Не удалось сформировать итоги',
        message: failure.message,
      }
  }
}

export function BriefErrorState({
  failure,
  retryLabel,
  retry,
  canSubmit,
  previewDemo,
}: Props) {
  const { icon: Icon, title, message } = describeFailure(failure, retryLabel)

  return (
    <div className={styles.error}>
      <div className={styles.art} aria-hidden="true">
        <Icon />
      </div>
      <div role="status">
        <h3>{title}</h3>
        <p>{message}</p>
      </div>
      {failure.kind === 'daily' && retryLabel ? (
        <Button variant="soft" onClick={previewDemo}>
          <BookOpen /> Посмотреть демопример
        </Button>
      ) : (
        <Button
          variant="soft"
          disabled={!canSubmit || Boolean(retryLabel)}
          onClick={retry}
        >
          <RotateCw /> {retryLabel ?? 'Повторить'}
        </Button>
      )}
    </div>
  )
}
