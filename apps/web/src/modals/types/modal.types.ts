import type { modalsRegistry } from '../registry/modals.registry'

export type ModalKey = keyof typeof modalsRegistry

export type ModalsContextType = {
  open: (key: ModalKey) => void
  close: () => void
}
