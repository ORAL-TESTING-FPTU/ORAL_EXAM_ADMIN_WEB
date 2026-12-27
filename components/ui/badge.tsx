// Adapted from the shadcn/ui New York registry.
import type { ComponentProps } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import styles from './primitives.module.css';

const badgeVariants = cva(styles.badge, {
  variants: { variant: { default: styles.positiveBadge, secondary: styles.neutralBadge, destructive: styles.negativeBadge, outline: styles.outline } },
  defaultVariants: { variant: 'default' },
});

export function Badge({ className, variant, asChild = false, ...props }: ComponentProps<'span'> & VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Component = asChild ? Slot : 'span';
  return <Component data-slot="badge" className={badgeVariants({ variant, className })} {...props} />;
}
