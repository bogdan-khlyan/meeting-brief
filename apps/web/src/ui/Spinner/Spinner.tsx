import { LoaderCircle } from 'lucide-react'

import styles from './Spinner.module.scss'

export function Spinner() {
  return <LoaderCircle className={styles.spinner} aria-hidden="true" />
}
