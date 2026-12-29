import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Field, FormModal } from '../components/Form.jsx';
import { PageHeader } from '../components/Layout.jsx';
import { Active, ListPanel } from '../components/Table.jsx';
import { useToast } from '../components/Toast.jsx';
import { formatDate, roleName } from '../format.js';
import { useList } from '../hooks.js';

export default function Users() {
  const { user: me, setUser } = useAuth();
  const list = useList('/users');
  const toast = useToast();
  const [dialog, setDialog] = useState(null); // { user? }
  const editing = dialog?.user;
  const isMe = editing?.id === me.id;

  async function save({ is_active: active, ...values }) {
    if (editing) {
      // Your own role and status are locked, so they are not in the form.
      const body = { role: editing.role, ...values, is_active: isMe || active === 'true' };
      await api.put(`/users/${editing.id}`, body);
      if (isMe) setUser(await api.get('/auth/me'));
    } else {
      await api.post('/users', values);
    }
    setDialog(null);
    toast(editing ? 'User updated.' : 'User added.');
    list.reload();
  }

  const columns = [
    { key: 'full_name', label: 'Name', render: (u) => <strong>{u.full_name}{u.id === me.id && ' (you)'}</strong> },
    { key: 'email', label: 'Email' },
    { key: 'role', label: 'Role', render: (u) => roleName[u.role] },
    { key: 'created_at', label: 'Added', render: (u) => formatDate(u.created_at) },
    { key: 'is_active', label: 'Status', render: (u) => <Active value={u.is_active} /> },
    { key: 'actions', label: 'Actions', render: (u) => (
      <button type="button" className="link" aria-label={`Edit ${u.full_name}`} onClick={() => setDialog({ user: u })}>Edit</button>
    ) },
  ];

  return (
    <>
      <PageHeader title="Users">
        <button type="button" className="button primary" onClick={() => setDialog({})}>Add user</button>
      </PageHeader>
      <ListPanel list={list} noun="user" columns={columns} searchLabel="Search name or email" empty="No users." />
      {dialog && (
        <FormModal title={editing ? 'Edit user' : 'Add user'} submitLabel={editing ? 'Save changes' : 'Add user'}
          onSubmit={save} onClose={() => setDialog(null)}>
          <Field label="Full name" name="full_name" defaultValue={editing?.full_name} autoFocus />
          <Field label="Email" name="email" type="email" autoComplete="off" defaultValue={editing?.email} />
          <Field label={editing ? 'New password' : 'Password'} name="password" type="password" autoComplete="new-password"
            hint={editing ? 'Leave blank to keep the current password.' : 'At least 8 characters.'} />
          {isMe ? <p className="hint">You cannot change your own role or deactivate yourself.</p> : (
            <div className="pair">
              <Field label="Role" name="role" as="select" defaultValue={editing?.role ?? 'librarian'}>
                <option value="librarian">Librarian</option>
                <option value="admin">Administrator</option>
              </Field>
              {editing && (
                <Field label="Status" name="is_active" as="select" defaultValue={String(Boolean(editing.is_active))}>
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </Field>
              )}
            </div>
          )}
        </FormModal>
      )}
    </>
  );
}
