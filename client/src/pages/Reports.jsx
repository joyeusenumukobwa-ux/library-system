import { useState } from 'react';
import { queryString } from '../api.js';
import { PageHeader } from '../components/Layout.jsx';
import { Status, Table } from '../components/Table.jsx';
import { downloadCsv, formatDate, plural, sourceName, today } from '../format.js';
import { useFetch } from '../hooks.js';

// text() is used for CSV files; render() for the screen when it differs from the raw value.
const date = (key, label) => ({ key, label, render: (r) => formatDate(r[key]), text: (r) => r[key]?.slice(0, 10) ?? '' });
const book = [{ key: 'title', label: 'Title' }, { key: 'author', label: 'Author' }, { key: 'isbn', label: 'ISBN' }];
const loan = [
  { key: 'title', label: 'Title' }, { key: 'member', label: 'Member' }, { key: 'membership_id', label: 'Membership ID' },
  date('borrowed_at', 'Borrowed'), date('due_date', 'Due'),
];
const returned = date('returned_at', 'Returned');
const status = { key: 'status', label: 'Status', render: (r) => <Status row={r} /> };
const daysLate = { key: 'days_late', label: 'Days late', number: true };

const reports = {
  borrowed: { label: 'Books on loan', dated: 'Borrowed', columns: [...loan, status] },
  overdue: { label: 'Overdue books', dated: 'Due', columns: [...loan, { key: 'phone', label: 'Phone' }, daysLate] },
  returned: { label: 'Returned books', dated: 'Returned', columns: [...loan, returned, daysLate] },
  history: { label: 'Borrowing history', dated: 'Borrowed', columns: [...loan, returned, status] },
  available: { label: 'Available books', columns: [...book, { key: 'category', label: 'Category' },
    { key: 'available_copies', label: 'Available', number: true }, { key: 'total_copies', label: 'Total', number: true }] },
  'new-books': { label: 'New books', dated: 'Received', columns: [...book,
    { key: 'source', label: 'Source', render: (r) => sourceName[r.source] }, { key: 'quantity', label: 'Copies', number: true },
    date('received_date', 'Received'), { key: 'recorded_by', label: 'Recorded by' }] },
  'most-borrowed': { label: 'Most borrowed books', dated: 'Borrowed', columns: [...book, { key: 'times_borrowed', label: 'Times borrowed', number: true }] },
};

function Results({ type, from, to }) {
  const report = reports[type];
  const { data, error, loading, reload } = useFetch(`/reports/${type}${queryString(report.dated ? { from, to } : {})}`);
  const rows = data?.rows ?? [];
  const ready = !loading && rows.length > 0;
  const period = report.dated && (from || to)
    ? `${report.dated} ${[from && `from ${formatDate(from)}`, to && `to ${formatDate(to)}`].filter(Boolean).join(' ')}`
    : `As of ${formatDate(today())}`;
  return (
    <section className="panel">
      <div className="report-heading">
        <div>
          <h2>{report.label}</h2>
          <p className="hint">{period}{ready && ` · ${plural(rows.length, 'row')}`}</p>
        </div>
        <div className="actions">
          <button type="button" className="button" disabled={!ready} onClick={() => downloadCsv(`${type}-${today()}.csv`, report.columns, rows)}>Download CSV</button>
          <button type="button" className="button" disabled={!ready} onClick={() => window.print()}>Print</button>
        </div>
      </div>
      <Table columns={report.columns} rows={rows} caption={report.label} loading={loading} error={error} onRetry={reload}
        empty="No records for this report." />
    </section>
  );
}

export default function Reports() {
  const [type, setType] = useState('borrowed');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const { dated } = reports[type];
  return (
    <>
      <PageHeader title="Reports" />
      <div className="report-options">
        <div className="field">
          <label htmlFor="report">Report</label>
          <select id="report" value={type} onChange={(e) => setType(e.target.value)}>
            {Object.entries(reports).map(([value, r]) => <option key={value} value={value}>{r.label}</option>)}
          </select>
        </div>
        {dated && (
          <>
            <div className="field"><label htmlFor="from">{dated} from</label><input id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
            <div className="field"><label htmlFor="to">{dated} to</label><input id="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
            {(from || to) && <button type="button" className="link" onClick={() => { setFrom(''); setTo(''); }}>Clear dates</button>}
          </>
        )}
      </div>
      {/* key: a new report must never show the previous report's rows */}
      <Results key={type} type={type} from={from} to={to} />
    </>
  );
}
