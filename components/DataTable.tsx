import type { ReactNode } from 'react';

type DataTableProps = {
  children: ReactNode;
  className?: string;
  wrapperClassName?: string;
  ariaLabel?: string;
};

export default function DataTable({ children, className = '', wrapperClassName = '', ariaLabel }: DataTableProps) {
  return (
    <div className={`submission-table-wrap${wrapperClassName ? ` ${wrapperClassName}` : ''}`} role={ariaLabel ? 'region' : undefined} aria-label={ariaLabel} tabIndex={ariaLabel ? 0 : undefined}>
      <table className={`submission-table${className ? ` ${className}` : ''}`} aria-label={ariaLabel}>
        {children}
      </table>
    </div>
  );
}
