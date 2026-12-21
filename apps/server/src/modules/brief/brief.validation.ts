import { generatedBrief, type Brief, type GeneratedTask } from './brief.schema.js'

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

  // Переносы строк отделяют реплики. Цитата не должна склеивать соседние строки.
  const source = transcript.split(/\r?\n/u).map(normalizeWhitespace).join('\n')
  const issues: string[] = []
  const uniqueTasks = new Map<string, Brief['tasks'][number]>()

  for (const [index, task] of parsed.data.tasks.entries()) {
    const verified = validateTask(task, source)
    const path = `tasks[${index}]`

    if (!verified) {
      issues.push(`${path}: нужна дословная цитата действия из одного предложения`)
      continue
    }

    for (const field of ['owner', 'deadline'] as const) {
      if (task[field] !== verified[field]) {
        issues.push(
          `${path}.${field}: нет общей цитаты действия и значения в одном предложении`,
        )
      }
    }

    uniqueTasks.set(JSON.stringify(verified), verified)
  }

  const tasks = [...uniqueTasks.values()]

  // Отброшенные поручения нельзя выдавать за встречу без задач.
  if (parsed.data.tasks.length && !tasks.length) {
    return { issues }
  }

  return { brief: { summary: parsed.data.summary, tasks }, issues }
}

function validateTask(
  task: GeneratedTask,
  transcript: string,
): Brief['tasks'][number] | null {
  const taskQuote = normalizeWhitespace(task.evidence.task)
  if (!hasTaskQuote(transcript, taskQuote)) {
    return null
  }

  // Подтверждённое поручение остаётся в итогах даже без исполнителя или срока.
  return {
    title: task.title,
    owner: validateTaskField(task, 'owner', transcript),
    deadline: validateTaskField(task, 'deadline', transcript),
  }
}

function validateTaskField(
  task: GeneratedTask,
  field: 'owner' | 'deadline',
  transcript: string,
): string | null {
  const value = task[field]
  const evidence = task.evidence[field]
  if (value === null || !evidence) {
    return null
  }

  const quote = normalizeWhitespace(evidence)
  if (
    crossesSentenceBoundary(quote) ||
    !containsExactPhrase(quote, normalizeWhitespace(value))
  ) {
    return null
  }

  const taskQuote = normalizeWhitespace(task.evidence.task)

  // Короткая цитата имени или срока уже входит в проверенную цитату поручения.
  if (containsExactPhrase(taskQuote, quote)) {
    return value
  }

  // Если цитата шире поручения, проверяем её целиком вместе с именем или сроком.
  if (containsExactPhrase(quote, taskQuote)) {
    return containsExactPhrase(transcript, quote) ? value : null
  }

  // Отдельная цитата должна стоять сразу до или после поручения в одном предложении.
  const adjacent =
    hasTaskQuote(transcript, `${quote} ${taskQuote}`) ||
    hasTaskQuote(transcript, `${taskQuote} ${quote}`)

  return adjacent ? value : null
}

function hasTaskQuote(transcript: string, taskQuote: string): boolean {
  return !crossesSentenceBoundary(taskQuote) && containsExactPhrase(transcript, taskQuote)
}

function crossesSentenceBoundary(quote: string): boolean {
  // Разделитель с пробелом внутри цитаты может связывать разные поручения.
  // Знак в конце цитаты допустим.
  return /[.!?;]\s/u.test(quote)
}

function containsExactPhrase(text: string, phrase: string): boolean {
  // Спецсимволы в цитате должны совпадать буквально, например в «C++».
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

  // По краям исключаем буквы и цифры, чтобы «5 мая» не совпало с частью «15 мая».
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'u')

  return pattern.test(text)
}

function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/gu, ' ').trim()
}
