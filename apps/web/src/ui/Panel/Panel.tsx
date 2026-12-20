import type { ComponentProps, ReactNode } from 'react'

import styles from './Panel.module.scss'

type PanelProps = Omit<ComponentProps<'section'>, 'title'> & {
  title: ReactNode
  action?: ReactNode
}

export function Panel({ title, action, className, children, ...props }: PanelProps) {
  const classes = [styles.panel, className].filter(Boolean).join(' ')

  return (
    <section className={classes} {...props}>
      <div className={styles.toolbar}>
        <h2>{title}</h2>
        {action}
      </div>

      {children}
    </section>
  )
}
