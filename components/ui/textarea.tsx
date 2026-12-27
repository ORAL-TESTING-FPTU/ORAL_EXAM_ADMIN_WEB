// Adapted from the shadcn/ui New York registry.
import type { ComponentProps } from 'react';
import { clsx } from 'clsx';
import styles from './primitives.module.css';

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea data-slot="textarea" className={clsx(styles.field, styles.textarea, className)} {...props} />;
}
