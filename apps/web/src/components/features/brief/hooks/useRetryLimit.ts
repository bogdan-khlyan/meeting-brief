import { useEffect, useState } from 'react'
import type { BriefFailure } from '@/api/brief/types'

export function useRetryLimit(failure?: BriefFailure): string | undefined {
  const retryAt = failure && 'retryAt' in failure ? failure.retryAt : 0
  const daily = failure?.kind === 'daily'
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    if (!retryAt) {
      return
    }

    // В фоновой вкладке таймеры замедляются. Считаем от времени разблокировки.
    let timer: ReturnType<typeof setTimeout>
    function refresh() {
      clearTimeout(timer)
      const current = Date.now()
      setNow(current)
      const remaining = retryAt - current
      if (remaining > 0) {
        timer = setTimeout(refresh, daily ? remaining : Math.min(1000, remaining))
      }
    }

    refresh()
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [retryAt, daily])

  if (now >= retryAt) {
    return
  }

  if (daily) {
    const date = new Date(retryAt)
    const day = date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
    const time = date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
    return `Доступно ${day} в ${time}`
  }

  const seconds = Math.ceil((retryAt - now) / 1000)
  const minutes = String(Math.floor(seconds / 60)).padStart(2, '0')
  return `Повторить через ${minutes}:${String(seconds % 60).padStart(2, '0')}`
}
