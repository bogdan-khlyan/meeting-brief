'use client'

import { createContext, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import BaseModal from '../base/BaseModal'
import { modalsRegistry } from '../registry/modals.registry'
import type { ModalKey, ModalsContextType } from '../types/modal.types'

export const ModalsContext = createContext<ModalsContextType | null>(null)

export function ModalsProvider({ children }: { children: ReactNode }) {
  const [key, setKey] = useState<ModalKey | null>(null)
  const [isOpen, setIsOpen] = useState(false)
  const modal = key && modalsRegistry[key]

  function open(next: ModalKey) {
    setKey(next)
    setIsOpen(true)
  }

  function close() {
    setIsOpen(false)
  }

  return (
    <ModalsContext.Provider value={{ open, close }}>
      {children}
      {modal &&
        createPortal(
          <BaseModal
            key={key}
            title={modal.title}
            isOpen={isOpen}
            onClose={close}
            onExited={() => setKey(null)}
          >
            <modal.component />
          </BaseModal>,
          document.body,
        )}
    </ModalsContext.Provider>
  )
}
