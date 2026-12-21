import { parseBriefFailure } from '../errors'
import type { Brief, BriefTask, BriefResponse } from '../types'

const REQUEST_TIMEOUT_MS = 55_000

export async function createBrief(transcript: string): Promise<BriefResponse> {
  const signal = AbortSignal.timeout(REQUEST_TIMEOUT_MS)

  try {
    const response = await fetch('/api/brief', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Brief': '1' },
      body: JSON.stringify({ transcript }),
      signal,
    })

    const payload: unknown = await response.json().catch(() => null)
    signal.throwIfAborted()

    if (!response.ok) {
      return { status: 'error', failure: parseBriefFailure(response, payload) }
    }

    if (!isBrief(payload)) {
      return {
        status: 'error',
        failure: { kind: 'technical', message: 'Сервис вернул некорректный результат.' },
      }
    }

    return { status: 'success', data: payload }
  } catch {
    if (signal.aborted) {
      return { status: 'error', failure: { kind: 'timeout' } }
    }

    return {
      status: 'error',
      failure: { kind: 'technical', message: 'Проверьте соединение и повторите запрос.' },
    }
  }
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
