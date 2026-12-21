import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'

import { Button } from '@/ui/Button/Button'
import { lockBodyScroll } from '../lock-scroll'

import styles from './BaseModal.module.scss'

const SWIPE_CLOSE_DISTANCE = 120

type BaseModalProps = {
  title: string
  isOpen: boolean
  onClose: () => void
  onExited: () => void
  children: ReactNode
}

export default function BaseModal({
  title,
  isOpen,
  onClose,
  onExited,
  children,
}: BaseModalProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const dragStart = useRef<number | null>(null)
  const [dragY, setDragY] = useState(0)

  useLayoutEffect(() => {
    const panel = dialog.current
    if (!panel) {
      return
    }

    const unlock = lockBodyScroll()
    panel.showModal()
    return () => {
      panel.close()
      unlock()
    }
  }, [])

  return (
    <dialog
      ref={dialog}
      className={styles.modal}
      aria-labelledby={titleId}
      data-open={isOpen}
      style={{ translate: dragY ? `0 ${dragY}px` : undefined }}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
      onAnimationEnd={(event) => {
        if (!isOpen && event.target === event.currentTarget) {
          onExited()
        }
      }}
    >
      <div className={styles.panel}>
        <div
          aria-hidden="true"
          className={styles.handle}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId)
            dragStart.current = event.clientY
          }}
          onPointerMove={(event) => {
            if (dragStart.current !== null) {
              setDragY(Math.max(0, event.clientY - dragStart.current))
            }
          }}
          onPointerUp={(event) => {
            if (
              dragStart.current !== null &&
              event.clientY - dragStart.current > SWIPE_CLOSE_DISTANCE
            ) {
              // Продолжаем анимацию с точки отпускания, без скачка к исходной позиции.
              dragStart.current = null
              onClose()
            }
          }}
          onLostPointerCapture={() => {
            if (dragStart.current !== null) {
              dragStart.current = null
              setDragY(0)
            }
          }}
        />
        <div className={styles.header}>
          <h2 id={titleId}>{title}</h2>
          <Button className={styles.close} aria-label="Закрыть" onClick={onClose}>
            <X />
          </Button>
        </div>
        <div className={styles.content}>{children}</div>
      </div>
    </dialog>
  )
}
