'use client';

// Adapted from the shadcn/ui New York registry. Styles use local CSS modules.
import type { ComponentProps } from 'react';
import * as AccordionPrimitive from '@radix-ui/react-accordion';
import { clsx } from 'clsx';
import { LuChevronDown } from 'react-icons/lu';
import styles from './primitives.module.css';

export function Accordion(props: ComponentProps<typeof AccordionPrimitive.Root>) {
  return <AccordionPrimitive.Root data-slot="accordion" {...props} />;
}

export function AccordionItem({ className, ...props }: ComponentProps<typeof AccordionPrimitive.Item>) {
  return <AccordionPrimitive.Item data-slot="accordion-item" className={clsx(styles.accordionItem, className)} {...props} />;
}

export function AccordionTrigger({ className, children, ...props }: ComponentProps<typeof AccordionPrimitive.Trigger>) {
  return <AccordionPrimitive.Header className={styles.accordionHeading}>
    <AccordionPrimitive.Trigger data-slot="accordion-trigger" className={clsx(styles.accordionTrigger, className)} {...props}>
      {children}<LuChevronDown className={styles.chevron} aria-hidden="true" />
    </AccordionPrimitive.Trigger>
  </AccordionPrimitive.Header>;
}

export function AccordionContent({ className, children, ...props }: ComponentProps<typeof AccordionPrimitive.Content>) {
  return <AccordionPrimitive.Content data-slot="accordion-content" {...props}>
    <div className={className}>{children}</div>
  </AccordionPrimitive.Content>;
}
