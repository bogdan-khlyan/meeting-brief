import type { Brief, BriefTask } from '../types'

const REQUEST_TIMEOUT_MS = 55_000

export class BriefRequestError extends Error {}

export async function createBrief(transcript: string): Promise<Brief> {
  const response = await fetch('/api/brief', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Brief': '1',
    },
    body: JSON.stringify({ transcript }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })

  const payload: unknown = await response.json()

  if (!response.ok) {
    const message =
      payload && typeof payload === 'object' && 'error' in payload ? payload.error : null

    throw new BriefRequestError(
      typeof message === 'string' && message.trim()
        ? message
        : 'Сервис временно недоступен.',
    )
  }

  if (!isBrief(payload)) {
    throw new BriefRequestError('Сервис вернул некорректный результат.')
  }

  return payload
}

function isBrief(value: unknown): value is Brief {
  if (
    !value ||
    typeof value !== 'object' ||
    !('summary' in value) ||
    !('tasks' in value)
  ) {
    return false
  }

  return isText(value.summary) && Array.isArray(value.tasks) && value.tasks.every(isTask)
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isTask(task: Partial<BriefTask> | null): task is BriefTask {
  return (
    task !== null &&
    isText(task.title) &&
    (task.owner === null || isText(task.owner)) &&
    (task.deadline === null || isText(task.deadline))
  )
}
