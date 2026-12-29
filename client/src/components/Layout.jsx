import { NavLink, Outlet } from 'react-router';
import { useAuth } from '../auth.jsx';
import { roleName } from '../format.js';

const links = [
  ['/', 'Dashboard'],
  ['/books', 'Books'],
  ['/members', 'Members'],
  ['/borrowings', 'Borrowing'],
  ['/acquisitions', 'Acquisitions'],
  ['/reports', 'Reports'],
];

export function Brand() {
  return (
    <span className="brand">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h5v18H3zM10 3h4v18h-4zM16 5l3.200-.9L23 20l-3.200.9z" /></svg>
      Library
    </span>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const items = user.role === 'admin' ? [...links, ['/users', 'Users']] : links;
  return (
    <div className="shell">
      <aside className="sidebar">
        <Brand />
        <nav aria-label="Main">
          {items.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>)}
        </nav>
        <div className="account">
          <div className="who">
            <strong>{user.full_name}</strong>
            <span>{roleName[user.role]}</span>
          </div>
          <button type="button" onClick={logout}>Log out</button>
        </div>
      </aside>
      <main><Outlet /></main>
    </div>
  );
}

export function PageHeader({ title, children }) {
  return (
    <header className="page-header">
      <title>{`${title} · Library`}</title>
      <h1>{title}</h1>
      <div className="actions">{children}</div>
    </header>
  );
}
