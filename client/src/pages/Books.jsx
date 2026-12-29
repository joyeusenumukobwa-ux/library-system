import { useState } from 'react';
import { api } from '../api.js';
import { Field, FormModal } from '../components/Form.jsx';
import { PageHeader } from '../components/Layout.jsx';
import { ListPanel, TitleCell } from '../components/Table.jsx';
import { useToast } from '../components/Toast.jsx';
import { today } from '../format.js';
import { useFetch, useList } from '../hooks.js';

function BookForm({ book, categories, onSaved, onClose }) {
  const [category, setCategory] = useState(String(book?.category_id ?? ''));

  async function save({ new_category: newCategory, ...values }) {
    if (category === 'new') {
      try {
        values.category_id = (await api.post('/categories', { name: newCategory })).id;
      } catch (error) {
        if (error.fields?.name) error.fields = { new_category: error.fields.name };
        throw error;
      }
    }
    if (book) await api.put(`/books/${book.id}`, values);
    else await api.post('/books', values);
    onSaved(book ? 'Book updated.' : `“${values.title.trim()}” added.`);
  }

  return (
    <FormModal title={book ? 'Edit book' : 'Add book'} submitLabel={book ? 'Save changes' : 'Add book'} onSubmit={save} onClose={onClose}>
      <Field label="Title" name="title" defaultValue={book?.title} autoFocus />
      <Field label="Author" name="author" defaultValue={book?.author} />
      <div className="pair">
        <Field label="Category" name="category_id" as="select" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Choose…</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          <option value="new">+ New category</option>
        </Field>
        {category === 'new'
          ? <Field label="New category name" name="new_category" />
          : <Field label="ISBN (optional)" name="isbn" defaultValue={book?.isbn ?? ''} />}
      </div>
      {category === 'new' && <Field label="ISBN (optional)" name="isbn" defaultValue={book?.isbn ?? ''} />}
      <div className="pair">
        <Field label="Publisher (optional)" name="publisher" defaultValue={book?.publisher ?? ''} />
        <Field label="Year published (optional)" name="publication_year" inputMode="numeric" defaultValue={book?.publication_year ?? ''} />
      </div>
      {book ? (
        <Field label="Total copies" name="total_copies" type="number" min="0" defaultValue={book.total_copies}
          hint={`${book.borrowed_copies} on loan. To record new stock, use Acquisitions instead.`} />
      ) : (
        <>
          <Field label="Copies" name="copies" type="number" min="0" defaultValue="1" />
          <div className="pair">
            <Field label="Source" name="source" as="select">
              <option value="purchased">Purchased</option>
              <option value="donated">Donated</option>
            </Field>
            <Field label="Date received" name="received_date" type="date" max={today()} defaultValue={today()} />
          </div>
        </>
      )}
    </FormModal>
  );
}

export default function Books() {
  const list = useList('/books', { category: '', available: '' });
  const categories = useFetch('/categories');
  const toast = useToast();
  const [dialog, setDialog] = useState(null); // { type: 'add' | 'edit' | 'delete', book }
  const close = () => setDialog(null);

  function saved(message) {
    close();
    toast(message);
    list.reload();
    categories.reload();
  }

  const columns = [
    { key: 'title', label: 'Book', render: (b) => <TitleCell row={b} /> },
    { key: 'category', label: 'Category' },
    { key: 'isbn', label: 'ISBN' },
    { key: 'publisher', label: 'Published', render: (b) => [b.publisher, b.publication_year].filter(Boolean).join(', ') || '—' },
    { key: 'available_copies', label: 'Available', number: true, render: (b) => (
      <span className={b.available_copies ? undefined : 'none-left'}>{b.available_copies} of {b.total_copies}</span>
    ) },
    { key: 'actions', label: 'Actions', render: (b) => (
      <div className="row-actions">
        <button type="button" className="link" aria-label={`Edit ${b.title}`} onClick={() => setDialog({ type: 'edit', book: b })}>Edit</button>
        <button type="button" className="link danger" aria-label={`Delete ${b.title}`} onClick={() => setDialog({ type: 'delete', book: b })}>Delete</button>
      </div>
    ) },
  ];

  return (
    <>
      <PageHeader title="Books">
        <button type="button" className="button primary" onClick={() => setDialog({ type: 'add' })}>Add book</button>
      </PageHeader>
      <ListPanel list={list} noun="book" columns={columns} searchLabel="Search title, author, ISBN or category"
        empty={list.filters.category || list.filters.available ? 'No books match these filters.' : 'No books yet. Add the first one to start the catalogue.'}>
        <select aria-label="Category" value={list.filters.category} onChange={(e) => list.setFilter('category', e.target.value)}>
          <option value="">All categories</option>
          {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <label className="check">
          <input type="checkbox" checked={Boolean(list.filters.available)} onChange={(e) => list.setFilter('available', e.target.checked ? 1 : '')} />
          Available only
        </label>
      </ListPanel>

      {(dialog?.type === 'add' || dialog?.type === 'edit') && (
        <BookForm book={dialog.book} categories={categories.data ?? []} onSaved={saved} onClose={close} />
      )}
      {dialog?.type === 'delete' && (
        <FormModal title="Delete book" submitLabel="Delete book" danger onClose={close}
          onSubmit={async () => { await api.delete(`/books/${dialog.book.id}`); saved('Book deleted.'); }}>
          <p>Delete <strong>{dialog.book.title}</strong> from the catalogue? Its borrowing history is kept.</p>
        </FormModal>
      )}
    </>
  );
}
