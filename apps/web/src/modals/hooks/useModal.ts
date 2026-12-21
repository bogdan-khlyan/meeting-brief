import { useContext } from 'react'

import { ModalsContext } from '../provider/ModalsProvider'

export function useModal() {
  const context = useContext(ModalsContext)
  if (!context) {
    throw new Error('useModal must be used inside ModalsProvider')
  }

  return context
}
