import { useState } from 'react';
import { call } from './api.js';
import { Load } from './Load.jsx';

export default function Users() {
  const [added, setAdded] = useState(0);
  const [error, setError] = useState('');
  const submit = (event) => {
    event.preventDefault();
    const form = event.target;
    setError('');
    call('/api/users', Object.fromEntries(new window.FormData(form)))
      .then(() => { form.reset(); setAdded((n) => n + 1); }, (failure) => setError(failure.message));
  };
  return (
    <div className="cards">
      <section className="card">
        <h2>Add a user</h2>
        <p className="quiet">To approve a pattern: one named user makes it, and a different named reviewer approves it.</p>
        <form className="sign-in" onSubmit={submit}>
          <label>User name<input name="name" pattern="[a-z0-9._\-]{1,40}" title="a-z, 0-9, dot, dash, underscore" required /></label>
          <label>Password (12 characters or more)<input name="password" type="password" minLength="12" autoComplete="new-password" required /></label>
          <label>Role<select name="role" defaultValue="user"><option>user</option><option>reviewer</option><option>admin</option></select></label>
          <button className="primary">Add user</button>
          {error && <p className="warn" role="alert">{error}</p>}
        </form>
      </section>
      <section className="card">
        <h2>Users</h2>
        <Load path={`/api/users?added=${added}`}>{({ users }) => (users.length ? (
          <table><thead><tr><th>Name</th><th>Role</th></tr></thead>
            <tbody>{users.map((u) => <tr key={u.name}><td>{u.name}</td><td>{u.role}</td></tr>)}</tbody></table>
        ) : <p>No named users yet.</p>)}</Load>
      </section>
    </div>
  );
}
