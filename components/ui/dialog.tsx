'use client';

// Adapted from the shadcn/ui New York registry.
import type { ComponentProps } from 'react';
import * as Primitive from '@radix-ui/react-dialog';
import { clsx } from 'clsx';

export const Dialog = Primitive.Root;
export const DialogTitle = Primitive.Title;
export const DialogDescription = Primitive.Description;
export const DialogClose = Primitive.Close;

export function DialogContent({ className, ...props }: ComponentProps<typeof Primitive.Content>) {
  return (
    <Primitive.Portal>
      <Primitive.Overlay data-slot="dialog-overlay" className="create-modal-backdrop">
        <Primitive.Content data-slot="dialog-content" className={clsx('create-modal', className)} {...props} />
      </Primitive.Overlay>
    </Primitive.Portal>
  );
}
