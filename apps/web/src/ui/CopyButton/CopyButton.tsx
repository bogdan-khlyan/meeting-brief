import { useRef, useState, useEffect } from 'react'
import { Check, Copy } from 'lucide-react'

import { Button } from '@/ui/Button/Button'

import styles from './CopyButton.module.scss'

export function CopyButton({
  value,
  label = 'Копировать',
}: {
  value: string
  label?: string
}) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setStatus('copied')
    } catch {
      setStatus('failed')
    }

    clearTimeout(timer.current)
    timer.current = setTimeout(() => setStatus('idle'), 2_200)
  }

  const labels = {
    idle: label,
    copied: 'Скопировано',
    failed: 'Нет доступа',
  }

  return (
    <Button className={styles.copy} onClick={copy} aria-live="polite">
      {status === 'copied' ? <Check /> : <Copy />}
      {labels[status]}
    </Button>
  )
}
