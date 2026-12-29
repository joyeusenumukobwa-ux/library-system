import { useState } from 'react';
import { api } from '../api.js';
import { Field, FormModal } from '../components/Form.jsx';
import { PageHeader } from '../components/Layout.jsx';
import { Active, ListPanel } from '../components/Table.jsx';
import { useToast } from '../components/Toast.jsx';
import { formatDate } from '../format.js';
import { useList } from '../hooks.js';

function MemberForm({ member, onSaved, onClose }) {
  async function save({ is_active: active, ...values }) {
    if (member) {
      await api.put(`/members/${member.id}`, { ...values, is_active: active === 'true' });
      onSaved('Member updated.');
    } else {
      const created = await api.post('/members', values);
      onSaved(`${values.full_name.trim()} registered as ${created.membership_id}.`);
    }
  }
  return (
    <FormModal title={member ? 'Edit member' : 'Register member'} submitLabel={member ? 'Save changes' : 'Register member'}
      onSubmit={save} onClose={onClose}>
      <Field label="Full name" name="full_name" defaultValue={member?.full_name} autoFocus />
      <Field label="Email" name="email" type="email" defaultValue={member?.email} />
      <Field label="Phone" name="phone" type="tel" defaultValue={member?.phone} />
      {member && (
        <Field label="Membership" name="is_active" as="select" defaultValue={String(Boolean(member.is_active))} hint="Inactive members cannot borrow books.">
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </Field>
      )}
    </FormModal>
  );
}

export default function Members() {
  const list = useList('/members', { active: '' });
  const toast = useToast();
  const [dialog, setDialog] = useState(null); // { member? }

  const columns = [
    { key: 'membership_id', label: 'Membership ID' },
    { key: 'full_name', label: 'Name', render: (m) => <strong>{m.full_name}</strong> },
    { key: 'email', label: 'Email' },
    { key: 'phone', label: 'Phone' },
    { key: 'created_at', label: 'Joined', render: (m) => formatDate(m.created_at) },
    { key: 'active_loans', label: 'On loan', number: true },
    { key: 'is_active', label: 'Status', render: (m) => <Active value={m.is_active} /> },
    { key: 'actions', label: 'Actions', render: (m) => (
      <button type="button" className="link" aria-label={`Edit ${m.full_name}`} onClick={() => setDialog({ member: m })}>Edit</button>
    ) },
  ];

  return (
    <>
      <PageHeader title="Members">
        <button type="button" className="button primary" onClick={() => setDialog({})}>Register member</button>
      </PageHeader>
      <ListPanel list={list} noun="member" columns={columns} searchLabel="Search name, ID, email or phone"
        empty={list.filters.active ? 'No active members.' : 'No members yet. Register the first one.'}>
        <label className="check">
          <input type="checkbox" checked={Boolean(list.filters.active)} onChange={(e) => list.setFilter('active', e.target.checked ? 1 : '')} />
          Active only
        </label>
      </ListPanel>
      {dialog && (
        <MemberForm member={dialog.member} onClose={() => setDialog(null)}
          onSaved={(message) => { setDialog(null); toast(message); list.reload(); }} />
      )}
    </>
  );
}
