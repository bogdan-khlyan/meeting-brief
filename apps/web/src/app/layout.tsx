import { Header } from '@/components/layouts/Header.client'

import { ModalsProvider } from '@/modals/provider/ModalsProvider'

import '@fontsource-variable/manrope'
import '@/styles/globals.scss'

export const viewport = { interactiveWidget: 'resizes-content' }

export const metadata = {
  title: 'Meeting Brief — Итоги встречи',
  description: 'Резюме и задачи по расшифровке встречи',
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>
        <ModalsProvider>
          <Header />
          {children}
        </ModalsProvider>
      </body>
    </html>
  )
}
