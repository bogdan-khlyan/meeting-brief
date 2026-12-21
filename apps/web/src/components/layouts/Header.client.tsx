'use client'

import { AudioLines, CircleHelp } from 'lucide-react'

import { useModal } from '@/modals/hooks/useModal'
import { Button } from '@/ui/Button/Button'

import styles from './Header.module.scss'

export function Header() {
  const { open } = useModal()

  return (
    <header className={styles.header}>
      <div className={`wrap row ${styles.inner}`}>
        <div className={styles.brand}>
          <span className={styles.logo}>
            <AudioLines />
          </span>
          Meeting Brief
        </div>
        <Button
          aria-label="Как это работает"
          className={styles.helpButton}
          aria-haspopup="dialog"
          onClick={() => open('help')}
        >
          <CircleHelp />
          <span>Как это работает</span>
        </Button>
      </div>
    </header>
  )
}
