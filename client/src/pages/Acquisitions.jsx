import { useState } from 'react';
import { api } from '../api.js';
import { Field, FormModal } from '../components/Form.jsx';
import { PageHeader } from '../components/Layout.jsx';
import { BookPicker } from '../components/Picker.jsx';
import { ListPanel, TitleCell } from '../components/Table.jsx';
import { useToast } from '../components/Toast.jsx';
import { formatDate, sourceName, today } from '../format.js';
import { useList } from '../hooks.js';

const columns = [
  { key: 'title', label: 'Book', render: (r) => <TitleCell row={r} /> },
  { key: 'source', label: 'Source', render: (r) => sourceName[r.source] },
  { key: 'quantity', label: 'Copies', number: true },
  { key: 'received_date', label: 'Received', render: (r) => formatDate(r.received_date) },
  { key: 'notes', label: 'Notes' },
  { key: 'recorded_by', label: 'Recorded by' },
];

export default function Acquisitions() {
  const list = useList('/acquisitions');
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  return (
    <>
      <PageHeader title="Acquisitions">
        <button type="button" className="button primary" onClick={() => setAdding(true)}>Record new copies</button>
      </PageHeader>
      <ListPanel list={list} noun="acquisition" columns={columns} searchLabel="Search title or author" empty="No books have been received yet." />
      {adding && (
        <FormModal title="Record new copies" submitLabel="Record copies" onClose={() => setAdding(false)}
          onSubmit={async (values) => {
            await api.post('/acquisitions', values);
            setAdding(false);
            toast('Copies recorded and added to stock.');
            list.reload();
          }}>
          <p className="hint">For books already in the catalogue. Add a new title from the Books page.</p>
          <BookPicker />
          <div className="pair">
            <Field label="Copies" name="quantity" type="number" min="1" defaultValue="1" />
            <Field label="Source" name="source" as="select">
              <option value="purchased">Purchased</option>
              <option value="donated">Donated</option>
            </Field>
          </div>
          <Field label="Date received" name="received_date" type="date" max={today()} defaultValue={today()} />
          <Field label="Notes (optional)" name="notes" placeholder="Supplier or donor" />
        </FormModal>
      )}
    </>
  );
}
