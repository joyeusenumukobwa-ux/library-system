import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { api } from '../api.js';
import { FormModal } from '../components/Form.jsx';
import { PageHeader } from '../components/Layout.jsx';
import { BookPicker, MemberPicker } from '../components/Picker.jsx';
import { ListPanel, Status, TitleCell } from '../components/Table.jsx';
import { useToast } from '../components/Toast.jsx';
import { formatDate } from '../format.js';
import { useList } from '../hooks.js';

const views = { active: 'On loan', overdue: 'Overdue', returned: 'Returned', all: 'All' };
const emptyText = {
  active: 'No books are on loan.', overdue: 'Nothing is overdue.', returned: 'No books have been returned yet.', all: 'No books have been borrowed yet.',
};

export default function Borrowings() {
  const { state } = useLocation(); // the dashboard can open this page on a view, or ready to lend
  const list = useList('/borrowings', { status: state?.status ?? 'active' });
  const toast = useToast();
  const [lending, setLending] = useState(Boolean(state?.lend));
  const [returning, setReturning] = useState(null);

  // Used once: refreshing the page should not open the dialog again.
  useEffect(() => window.history.replaceState({}, ''), []);

  function done(message) {
    setLending(false);
    setReturning(null);
    toast(message);
    list.reload();
  }

  const columns = [
    { key: 'title', label: 'Book', render: (r) => <TitleCell row={r} /> },
    { key: 'member', label: 'Member', render: (r) => (
      <div className="title-cell"><strong>{r.member}</strong><span>{r.membership_id} · {r.phone}</span></div>
    ) },
    { key: 'borrowed_at', label: 'Borrowed', render: (r) => formatDate(r.borrowed_at) },
    { key: 'due_date', label: 'Due', render: (r) => formatDate(r.due_date) },
    { key: 'returned_at', label: 'Returned', render: (r) => formatDate(r.returned_at) },
    { key: 'status', label: 'Status', render: (r) => <Status row={r} /> },
    { key: 'actions', label: 'Actions', render: (r) => !r.returned_at && (
      <button type="button" className="button small" aria-label={`Return ${r.title}, borrowed by ${r.member}`} onClick={() => setReturning(r)}>Return</button>
    ) },
  ].filter((c) => c.key !== 'returned_at' || ['returned', 'all'].includes(list.filters.status))
    .filter((c) => c.key !== 'actions' || list.filters.status !== 'returned');

  return (
    <>
      <PageHeader title="Borrowing">
        <button type="button" className="button primary" onClick={() => setLending(true)}>Lend a book</button>
      </PageHeader>
      <ListPanel list={list} noun="loan" columns={columns} searchLabel="Search book, member or membership ID" empty={emptyText[list.filters.status]}>
        <div className="segments" role="group" aria-label="Show">
          {Object.entries(views).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={list.filters.status === value} onClick={() => list.setFilter('status', value)}>{label}</button>
          ))}
        </div>
      </ListPanel>

      {lending && (
        <FormModal title="Lend a book" submitLabel="Lend book" onClose={() => setLending(false)}
          onSubmit={async (values) => {
            const loan = await api.post('/borrowings', values);
            done(`Book lent. It is due back on ${formatDate(loan.due_date)}.`);
          }}>
          <MemberPicker />
          <BookPicker unavailable={(b) => (b.available_copies ? '' : 'No copies available')} />
        </FormModal>
      )}
      {returning && (
        <FormModal title="Return book" submitLabel="Confirm return" onClose={() => setReturning(null)}
          onSubmit={async () => { await api.post(`/borrowings/${returning.id}/return`); done('Book returned.'); }}>
          <p><strong>{returning.title}</strong>, borrowed by {returning.member} on {formatDate(returning.borrowed_at)}.</p>
          <p><Status row={returning} /></p>
        </FormModal>
      )}
    </>
  );
}
