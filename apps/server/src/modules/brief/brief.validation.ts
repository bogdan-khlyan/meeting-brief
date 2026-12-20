import { generatedBrief, type Brief, type GeneratedTask } from './brief.schema.js'
import {
  confirmsAction,
  confirmsField,
  normalize,
  normalizeTranscript,
} from './task-evidence.js'

export type ValidationResult = {
  brief?: Brief
  issues: string[]
}

export function validateBrief(raw: unknown, transcript: string): ValidationResult {
  const parsed = generatedBrief.safeParse(raw)

  if (!parsed.success) {
    // В инструкции для повтора передаём только путь и код ошибки без текста модели.
    const issues = parsed.error.issues.map(
      ({ path, code }) => `${path.join('.') || 'ответ'}: нарушение JSON Schema (${code})`,
    )

    return { issues }
  }

  const source = normalizeTranscript(transcript)
  const issues: string[] = []
  const uniqueTasks = new Map<string, Brief['tasks'][number]>()

  for (const [index, task] of parsed.data.tasks.entries()) {
    const verified = verifyTask(task, source, index, issues)

    if (verified) {
      uniqueTasks.set(JSON.stringify(verified), verified)
    }
  }

  const tasks = [...uniqueTasks.values()]

  // Отброшенные поручения нельзя выдавать за встречу без задач.
  if (parsed.data.tasks.length && !tasks.length) {
    return { issues }
  }

  return { brief: { summary: parsed.data.summary, tasks }, issues }
}

function verifyTask(
  task: GeneratedTask,
  source: string,
  index: number,
  issues: string[],
): Brief['tasks'][number] | null {
  const action = normalize(task.evidence.task)
  const path = `tasks[${index}]`

  if (!confirmsAction(source, action)) {
    issues.push(`${path}: нужна дословная цитата действия из одного предложения`)
    return null
  }

  // Если само поручение подтверждено, его можно показать и без имени или срока.
  const verified = { title: task.title, owner: task.owner, deadline: task.deadline }

  for (const field of ['owner', 'deadline'] as const) {
    const value = task[field]

    if (value !== null && !confirmsField(source, action, value, task.evidence[field])) {
      verified[field] = null
      issues.push(
        `${path}.${field}: нет общей цитаты действия и значения в одном предложении`,
      )
    }
  }

  return verified
}
