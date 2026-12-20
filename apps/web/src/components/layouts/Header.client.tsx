'use client'

import { useRef } from 'react'
import { AudioLines, CircleHelp, X } from 'lucide-react'
import { MAX_TRANSCRIPT_LENGTH } from '@/api/brief/constants'

import { Button } from '@/ui/Button/Button'

import styles from './Header.module.scss'

export function Header() {
  const help = useRef<HTMLDialogElement>(null)

  return (
    <>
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
            onClick={() => help.current?.showModal()}
          >
            <CircleHelp />
            <span>Как это работает</span>
          </Button>
        </div>
      </header>
      <dialog aria-label="Как это работает" className={styles.help} ref={help}>
        <div className="row">
          <h2>Как это работает</h2>
          <Button aria-label="Закрыть" onClick={() => help.current?.close()}>
            <X />
          </Button>
        </div>
        <p>
          Вставьте до {MAX_TRANSCRIPT_LENGTH.toLocaleString('ru-RU')} символов. Сохраните
          имена говорящих, чтобы было проще определить ответственных.
        </p>
        <p>
          Нажмите «Сформировать итоги» или Ctrl / ⌘ + Enter. Текст отправится в DeepSeek.
          Правила хранения провайдера могут отличаться. Не передавайте конфиденциальные
          данные.
        </p>
        <p>
          Проверьте вывод модели по оригиналу перед копированием. При изменении текста
          результат сбрасывается.
        </p>
        <p>
          Для знакомства используйте «Пример встречи». Для неизменённого примера
          показываем готовый результат локально.
        </p>
      </dialog>
    </>
  )
}
