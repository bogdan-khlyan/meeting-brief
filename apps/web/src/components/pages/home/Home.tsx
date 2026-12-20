import { LockKeyhole } from 'lucide-react'

import { BriefWorkspace } from '@/components/features/brief/BriefWorkspace.client'

import styles from './Home.module.scss'

export function Home() {
  return (
    <main className="wrap">
      <h1 className={styles.title}>Итоги встречи</h1>
      <p className={styles.intro}>
        Превратите расшифровку в краткое резюме и задачи с ответственными и сроками.
      </p>
      <BriefWorkspace />
      <footer className={styles.footer}>
        <LockKeyhole />
        Мы не сохраняем текст встречи и итоги
      </footer>
    </main>
  )
}
