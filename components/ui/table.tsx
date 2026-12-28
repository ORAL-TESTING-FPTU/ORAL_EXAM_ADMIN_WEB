import { Fragment, type ReactNode } from 'react';
import styles from './table.module.css';

export type TableColumn<T> = {
  label: string;
  render: (item: T) => ReactNode;
};

type TableProps<T> = {
  label: string;
  items: T[];
  onRowClick?: (item: T) => void;
  selectedId?: string;
  columns: TableColumn<T>[];
  detail?: (item: T) => ReactNode;
};

export function Table<T extends { id: string }>({ label, items, columns, detail, onRowClick, selectedId }: TableProps<T>) {
  if (!items.length) return <p className="empty-state">Chưa có {label.toLocaleLowerCase('vi')}.</p>;
  return (
    <div data-slot="table-container" className={styles.container}>
      <table data-slot="table" aria-label={label} className={styles.table}>
        <thead>
          <tr>{columns.map(column => <th scope="col" key={column.label}>{column.label}</th>)}</tr>
        </thead>
        <tbody>
          {items.map(item => {
            const extra = detail?.(item);
            return (
              <Fragment key={item.id}>
                <tr onClick={onRowClick ? event => {
                  if (!(event.target as Element).closest('button, a, input, select, textarea')) onRowClick(item);
                } : undefined} data-selected={selectedId === item.id || undefined}>
                  {columns.map(column => (
                    <td key={column.label} data-label={column.label}>{column.render(item)}</td>
                  ))}
                </tr>
                {extra && <tr className={styles.detail}><td colSpan={columns.length}>{extra}</td></tr>}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
