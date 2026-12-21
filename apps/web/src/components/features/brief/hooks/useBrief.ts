import { useState } from 'react'
import { MAX_TRANSCRIPT_LENGTH } from '@/api/brief/constants'
import { createBrief } from '@/api/brief/services/brief.service.client'
import type { BriefResponse } from '@/api/brief/types'

import { demoTranscript } from '../demo'
import { useRetryLimit } from './useRetryLimit'

export type BriefState =
  { status: 'idle' | 'loading' | 'demo' | 'preview' } | BriefResponse

export function useBrief() {
  const [text, setText] = useState('')
  const [state, setState] = useState<BriefState>({ status: 'idle' })
  const [showDemo, setShowDemo] = useState(false)
  const retryLabel = useRetryLimit(state.status === 'error' ? state.failure : undefined)

  const loading = state.status === 'loading'
  const tooLong = text.length > MAX_TRANSCRIPT_LENGTH
  const isDemo = text === demoTranscript
  const canSubmit =
    !loading && !tooLong && Boolean(text.trim()) && (!retryLabel || isDemo)

  function edit(value: string) {
    setText(value)
    setShowDemo(false)
    // Правка сбрасывает предыдущий результат, но не ограничение сервера.
    if (!retryLabel) {
      setState({ status: 'idle' })
    }
  }

  async function submit() {
    if (!canSubmit) {
      return
    }

    if (isDemo) {
      setShowDemo(true)
      return
    }

    setShowDemo(false)
    setState({ status: 'loading' })
    setState(await createBrief(text))
  }

  // Просмотр примера не заменяет ответ сервера с действующей квотой.
  const demoStatus = isDemo ? 'demo' : 'preview'
  const result: BriefState = showDemo ? { status: demoStatus } : state

  return {
    submit,
    editor: {
      text,
      edit,
      isDemo,
      canSubmit,
      loading,
      tooLong,
      blockedLabel: isDemo ? undefined : retryLabel,
    },
    result: {
      state: result,
      setShowDemo,
      retryLabel,
      canSubmit,
    },
  }
}
