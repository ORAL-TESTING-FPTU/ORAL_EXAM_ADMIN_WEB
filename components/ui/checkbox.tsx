'use client';

// Adapted from the shadcn/ui New York registry.
import type { ComponentProps } from 'react';
import * as Primitive from '@radix-ui/react-checkbox';
import { clsx } from 'clsx';
import { LuCheck } from 'react-icons/lu';
import styles from './primitives.module.css';

export function Checkbox({ className, ...props }: ComponentProps<typeof Primitive.Root>) {
  return (
    <Primitive.Root data-slot="checkbox" className={clsx(styles.checkbox, className)} {...props}>
      <Primitive.Indicator data-slot="checkbox-indicator">
        <LuCheck aria-hidden="true" size={13} strokeWidth={3} />
      </Primitive.Indicator>
    </Primitive.Root>
  );
}
