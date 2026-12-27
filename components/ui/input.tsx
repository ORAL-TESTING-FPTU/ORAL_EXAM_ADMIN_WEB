// Adapted from the shadcn/ui New York registry.
import type { ComponentProps } from 'react';
import { clsx } from 'clsx';
import styles from './primitives.module.css';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input data-slot="input" className={clsx(styles.field, className)} {...props} />;
}
