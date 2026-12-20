export function normalizeTranscript(transcript: string): string {
  // Сохраняем переносы строк, чтобы не склеить цитату из соседних реплик.
  return transcript.split(/\r?\n/u).map(normalize).join('\n')
}

export function confirmsAction(source: string, action: string): boolean {
  return isSingleSentence(action) && containsPhrase(source, action)
}

function isSingleSentence(text: string): boolean {
  return !/[.!?;]\s/u.test(text)
}

export function normalize(text: string): string {
  return text.replace(/\s+/gu, ' ').trim()
}

function containsPhrase(text: string, phrase: string): boolean {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  // Проверяем границы фразы, иначе «5 мая» совпадёт с частью «15 мая».
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'u')

  return pattern.test(text)
}

export function confirmsField(
  source: string,
  action: string,
  value: string,
  evidence: string | null,
) {
  if (!evidence) {
    return false
  }

  const context = normalize(evidence)

  if (!containsPhrase(context, normalize(value)) || !isSingleSentence(context)) {
    return false
  }

  // Модель иногда цитирует только имя или срок. В этом случае требуем,
  // чтобы поле было внутри действия или непосредственно примыкало к нему.
  if (containsPhrase(action, context)) {
    return true
  }

  if (containsPhrase(context, action)) {
    return containsPhrase(source, context)
  }

  const adjacent = [`${action} ${context}`, `${context} ${action}`]

  return adjacent.some(
    (phrase) => isSingleSentence(phrase) && containsPhrase(source, phrase),
  )
}
