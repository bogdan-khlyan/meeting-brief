import { useState } from 'react'
import { MAX_TRANSCRIPT_LENGTH } from '@/api/brief/constants'
import type { Brief } from '@/api/brief/types'

import { createBrief, BriefRequestError } from '@/api/brief/services/brief.service.client'
import { demoBrief, demoTranscript } from '../demo'

export type BriefState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; data: Brief; demo: boolean }

export function useBrief() {
  const [text, setText] = useState('')
  const [state, setState] = useState<BriefState>({ status: 'idle' })

  const loading = state.status === 'loading'
  const tooLong = text.length > MAX_TRANSCRIPT_LENGTH
  const isDemo = text === demoTranscript
  const canSubmit = !loading && !tooLong && Boolean(text.trim())

  function edit(value: string) {
    setText(value)
    setState({ status: 'idle' })
  }

  async function submit() {
    if (!canSubmit) {
      return
    }

    if (isDemo) {
      setState({ status: 'success', data: demoBrief, demo: true })
      return
    }

    setState({ status: 'loading' })

    try {
      const data = await createBrief(text)
      setState({ status: 'success', data, demo: false })
    } catch (error) {
      const message =
        error instanceof BriefRequestError
          ? error.message
          : 'Проверьте соединение и повторите запрос.'

      setState({ status: 'error', message })
    }
  }

  return {
    state,
    submit,
    editor: { text, edit, isDemo, canSubmit, loading, tooLong },
  }
}
