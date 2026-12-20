import type { ComponentProps } from 'react'

import styles from './Button.module.scss'

type ButtonProps = ComponentProps<'button'> & {
  variant?: 'plain' | 'soft' | 'primary'
}

export function Button({
  variant = 'plain',
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  const classes = [styles.button, styles[variant], className].filter(Boolean).join(' ')

  return <button type={type} className={classes} {...props} />
}
