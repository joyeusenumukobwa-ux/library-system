import { formatNumber, plural } from '../format.js';
import { PAGE_SIZE } from '../hooks.js';

/** columns: { key, label, render?(row), number? } */
export function Table({ columns, rows, caption, empty = 'Nothing here yet.', loading, error, onRetry }) {
  if (error) {
    return (
      <div className="empty" role="alert">
        <p>{error.message}</p>
        {onRetry && <button type="button" className="button" onClick={onRetry}>Try again</button>}
      </div>
    );
  }
  if (!rows.length) return <div className="empty"><p>{loading ? 'Loading…' : empty}</p></div>;
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-label={caption}>
      <table aria-busy={loading || undefined}>
        <thead>
          <tr>{columns.map((c) => <th key={c.key} scope="col" className={c.number ? 'number' : undefined}>{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              {columns.map((c) => (
                <td key={c.key} className={c.number ? 'number' : undefined}>{c.render ? c.render(row) : row[c.key] ?? '—'}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The search box, filters, table and page buttons shared by every list page. */
export function ListPanel({ list, noun, searchLabel, columns, empty, children }) {
  const first = (list.page - 1) * PAGE_SIZE + 1;
  return (
    <section className="panel">
      <div className="toolbar">
        <input type="search" aria-label={searchLabel} placeholder={searchLabel} value={list.search}
          maxLength={100} onChange={(e) => list.setSearch(e.target.value)} />
        {children}
      </div>
      <Table columns={columns} rows={list.rows} caption={`${noun} list`} loading={list.loading} error={list.error} onRetry={list.reload}
        empty={list.search ? `No ${noun}s match “${list.search}”.` : empty} />
      {list.total > 0 && (
        <div className="pager">
          <span>{list.pages > 1
            ? `${formatNumber(first)}–${formatNumber(first + list.rows.length - 1)} of ${plural(list.total, noun)}`
            : plural(list.total, noun)}</span>
          {list.pages > 1 && (
            <div>
              <button type="button" className="button" disabled={list.page <= 1} onClick={() => list.setPage(list.page - 1)}>Previous</button>
              <button type="button" className="button" disabled={list.page >= list.pages} onClick={() => list.setPage(list.page + 1)}>Next</button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export const TitleCell = ({ row }) => <div className="title-cell"><strong>{row.title}</strong><span>{row.author}</span></div>;

export function Status({ row }) {
  if (row.status === 'overdue') return <span className="badge overdue">{plural(row.days_late, 'day')} overdue</span>;
  if (row.status === 'returned') {
    return <span className="badge returned">Returned{row.days_late > 0 && `, ${plural(row.days_late, 'day')} late`}</span>;
  }
  return <span className="badge borrowed">On loan</span>;
}

export const Active = ({ value }) => <span className={`badge ${value ? 'returned' : 'inactive'}`}>{value ? 'Active' : 'Inactive'}</span>;
