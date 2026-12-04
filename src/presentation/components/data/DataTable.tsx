import type { ReactNode } from 'react';
import { Skeleton } from '../ui/Skeleton';
import { EmptyState } from '../feedback/EmptyState';
import { ErrorState } from '../feedback/ErrorState';
import { cn } from '@shared/lib/cn';

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  width?: string;
  align?: 'left' | 'right' | 'center';
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[] | undefined;
  rowKey: (row: T) => string;
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  onRowClick?: (row: T) => void;
  /** Carte mobile (< md). Sur desktop, le tableau reste affiché. */
  mobileCard?: (row: T) => ReactNode;
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  loading,
  error,
  onRetry,
  emptyTitle,
  emptyDescription,
  emptyAction,
  onRowClick,
  mobileCard,
}: DataTableProps<T>) {
  if (error) return <ErrorState error={error} onRetry={onRetry} />;

  const rows = data ?? [];
  const empty = !loading && rows.length === 0;

  return (
    <div className="space-y-3">
      {mobileCard ? (
        <div className="grid gap-3 md:hidden">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={`m-${i}`} className="h-28 w-full rounded-[18px]" />)
            : empty
              ? null
              : rows.map((row) => (
                  <div
                    key={rowKey(row)}
                    role={onRowClick ? 'button' : undefined}
                    tabIndex={onRowClick ? 0 : undefined}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    onKeyDown={
                      onRowClick
                        ? (event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              onRowClick(row);
                            }
                          }
                        : undefined
                    }
                    className={cn(
                      'rounded-[18px] border border-border bg-surface p-4 shadow-card',
                      onRowClick && 'cursor-pointer active:scale-[0.99]',
                    )}
                  >
                    {mobileCard(row)}
                  </div>
                ))}
        </div>
      ) : null}

      <div className={cn('overflow-hidden rounded-[18px] border border-border bg-surface shadow-card', mobileCard && 'hidden md:block')}>
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full table-auto min-w-[640px]">
            <thead className="bg-surfaceMuted">
              <tr>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    scope="col"
                    style={{ width: col.width }}
                    className={cn(
                      'px-4 py-3 text-2xs font-bold uppercase tracking-wider text-muted',
                      col.align === 'right' && 'text-right',
                      col.align === 'center' && 'text-center',
                      !col.align && 'text-left',
                    )}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading
                ? Array.from({ length: 6 }).map((_, i) => (
                    <tr key={`s-${i}`}>
                      {columns.map((col) => (
                        <td key={col.key} className="px-4 py-3.5">
                          <Skeleton className="h-4 w-full" />
                        </td>
                      ))}
                    </tr>
                  ))
                : rows.map((row) => (
                    <tr
                      key={rowKey(row)}
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                      className={cn(
                        'group transition-colors',
                        onRowClick && 'cursor-pointer hover:bg-surfaceMuted/60',
                      )}
                    >
                      {columns.map((col) => (
                        <td
                          key={col.key}
                          className={cn(
                            'px-4 py-3.5 text-sm text-foreground',
                            col.align === 'right' && 'text-right',
                            col.align === 'center' && 'text-center',
                            col.className,
                          )}
                        >
                          {col.cell(row)}
                        </td>
                      ))}
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
        {empty ? <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} /> : null}
      </div>

      {mobileCard && empty ? (
        <div className="md:hidden rounded-[18px] border border-border bg-surface shadow-card">
          <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
        </div>
      ) : null}
    </div>
  );
}
