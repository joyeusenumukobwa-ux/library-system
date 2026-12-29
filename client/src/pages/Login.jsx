import { useState } from 'react';
import { useAuth } from '../auth.jsx';
import { Brand } from '../components/Layout.jsx';

export default function Login() {
  const { login, notice } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await login(form.get('email'), form.get('password'));
    } catch (e) {
      setError(Object.values(e.fields ?? {})[0] || e.message);
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <title>Log in · Library</title>
      <form onSubmit={submit}>
        <Brand />
        <h1>Log in</h1>
        {(error || notice) && <p className="alert" role="alert">{error || notice}</p>}
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="username" required autoFocus />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        <button type="submit" className="button primary" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
        <p className="hint">Forgotten your password? An administrator can set a new one.</p>
      </form>
    </div>
  );
}
