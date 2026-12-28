'use client';

// Adapted from the shadcn/ui New York registry.
import type { ComponentProps } from 'react';
import * as Primitive from '@radix-ui/react-radio-group';
import { clsx } from 'clsx';
import styles from './primitives.module.css';

export function RadioGroup({ className, ...props }: ComponentProps<typeof Primitive.Root>) {
  return <Primitive.Root data-slot="radio-group" className={clsx(styles.radioGroup, className)} {...props} />;
}

export function RadioGroupItem({ className, ...props }: ComponentProps<typeof Primitive.Item>) {
  return (
    <Primitive.Item data-slot="radio-group-item" className={clsx(styles.radio, className)} {...props}>
      <Primitive.Indicator data-slot="radio-group-indicator" className={styles.radioDot} />
    </Primitive.Item>
  );
}
