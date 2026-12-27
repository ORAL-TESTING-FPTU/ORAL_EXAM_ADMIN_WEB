// Adapted from the shadcn/ui New York registry.
import type { ComponentProps } from 'react';
import { clsx } from 'clsx';
import styles from './primitives.module.css';

export function Alert({ className, variant = 'default', ...props }: ComponentProps<'div'> & { variant?: 'default' | 'destructive' }) {
  return <div data-slot="alert" data-variant={variant} role="alert" className={clsx(styles.alert, className)} {...props} />;
}

export function AlertDescription({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="alert-description" className={clsx(styles.alertDescription, className)} {...props} />;
}
