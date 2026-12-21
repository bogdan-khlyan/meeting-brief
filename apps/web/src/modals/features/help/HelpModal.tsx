import { MAX_TRANSCRIPT_LENGTH } from '@/api/brief/constants'

import styles from './HelpModal.module.scss'

export function HelpModal() {
  return (
    <div className={styles.help}>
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
        Для знакомства используйте «Пример встречи». Для неизменённого примера показываем
        готовый результат локально.
      </p>
    </div>
  )
}
