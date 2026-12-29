import { Link } from 'react-router';
import { PageHeader } from '../components/Layout.jsx';
import { Status, Table, TitleCell } from '../components/Table.jsx';
import { formatDate, formatNumber, plural, sourceName } from '../format.js';
import { useFetch } from '../hooks.js';

const borrowingColumns = [
  { key: 'title', label: 'Book', render: (r) => <TitleCell row={r} /> },
  { key: 'member', label: 'Member' },
  { key: 'due_date', label: 'Due', render: (r) => formatDate(r.due_date) },
  { key: 'status', label: 'Status', render: (r) => <Status row={r} /> },
];
const bookColumns = [
  { key: 'title', label: 'Book', render: (r) => <TitleCell row={r} /> },
  { key: 'source', label: 'Source', render: (r) => sourceName[r.source] },
  { key: 'quantity', label: 'Copies', number: true },
];

export default function Dashboard() {
  const { data, error, loading, reload } = useFetch('/dashboard');
  if (!data) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <section className="panel"><Table rows={[]} columns={[]} loading={loading} error={error} onRetry={reload} /></section>
      </>
    );
  }
  const share = data.total_copies ? (data.available_copies / data.total_copies) * 100 : 0;
  return (
    <>
      <PageHeader title="Dashboard">
        <Link className="button primary" to="/borrowings" state={{ lend: true }}>Lend a book</Link>
      </PageHeader>

      {data.overdue_books > 0 && (
        <Link className="overdue-notice" to="/borrowings" state={{ status: 'overdue' }}>
          <strong>{plural(data.overdue_books, 'loan')} overdue</strong>
          <span>See who to contact</span>
        </Link>
      )}

      <section className="panel summary" aria-label="Library summary">
        <div className="shelf">
          <p><strong>{formatNumber(data.available_copies)}</strong> of {formatNumber(data.total_copies)} {data.total_copies === 1 ? 'copy' : 'copies'} on the shelf</p>
          <div className="bar" aria-hidden="true"><span style={{ width: `${share}%` }} /></div>
        </div>
        <dl>
          <div><dt>Titles</dt><dd>{formatNumber(data.total_books)}</dd></div>
          <div><dt>On loan</dt><dd>{formatNumber(data.borrowed_copies)}</dd></div>
          <div><dt>Overdue</dt><dd>{formatNumber(data.overdue_books)}</dd></div>
          <div><dt>Members</dt><dd>{formatNumber(data.total_members)}</dd></div>
        </dl>
      </section>

      <div className="columns">
        <section className="panel">
          <h2>Recent borrowing</h2>
          <Table columns={borrowingColumns} rows={data.recent_borrowings} caption="Recent borrowing" empty="No books have been borrowed yet." />
        </section>
        <section className="panel">
          <h2>Recently added books</h2>
          <Table columns={bookColumns} rows={data.recent_books} caption="Recently added books" empty="No books have been added yet." />
        </section>
      </div>
    </>
  );
}
