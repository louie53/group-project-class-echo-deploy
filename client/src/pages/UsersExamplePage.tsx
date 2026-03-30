import { useState } from 'react';
import { useUsers } from '../hooks/useUsers';

const Styles: Record<string, React.CSSProperties> = {
  container: {
    maxWidth: '800px',
    margin: '0 auto',
  },
  header: {
    borderBottom: '1px solid #e5e7eb',
    paddingBottom: '24px',
    marginBottom: '24px',
  },
  title: {
    fontSize: '24px',
    fontWeight: 700,
    color: '#111827',
    margin: '0 0 8px 0',
  },
  subtitle: {
    color: '#6b7280',
    margin: 0,
  },
  addForm: {
    background: '#fff',
    padding: '24px',
    borderRadius: '8px',
    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
    marginBottom: '32px',
    display: 'flex',
    gap: '16px',
    alignItems: 'flex-end',
  },
  inputGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    flex: 1,
  },
  label: {
    fontSize: '14px',
    fontWeight: 500,
    color: '#374151',
  },
  input: {
    padding: '10px 12px',
    border: '1px solid #d1d5db',
    borderRadius: '6px',
    fontSize: '14px',
    outline: 'none',
  },
  submitBtn: {
    background: '#2563eb',
    color: 'white',
    border: 'none',
    padding: '10px 20px',
    borderRadius: '6px',
    fontWeight: 500,
    cursor: 'pointer',
    height: '42px',
    transition: 'background 0.2s',
  },
  userList: {
    display: 'grid',
    gap: '16px',
  },
  userCard: {
    background: '#fff',
    padding: '20px',
    borderRadius: '8px',
    boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    border: '1px solid #e5e7eb',
  },
  userInfoH3: {
    margin: '0 0 4px 0',
    fontSize: '16px',
    fontWeight: 600,
    color: '#111827',
  },
  userInfoP: {
    margin: 0,
    color: '#6b7280',
    fontSize: '14px',
  },
  deleteBtn: {
    background: '#fee2e2',
    color: '#dc2626',
    border: 'none',
    padding: '8px 12px',
    borderRadius: '6px',
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  errorText: {
    color: '#dc2626',
    marginTop: '-20px',
    marginBottom: '20px',
    fontSize: '14px',
  },
};

const UsersExamplePage = () => {
  const { users, loading, error, handleCreateUser, handleDeleteUser } = useUsers();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [submitError, setSubmitError] = useState('');

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (!name.trim() || !email.trim()) {
      setSubmitError('Name and email are required');
      return;
    }

    const { success, message } = await handleCreateUser(name, email);
    if (success) {
      setName('');
      setEmail('');
    } else {
      setSubmitError(message || 'Failed to create user');
    }
  };

  if (loading) return <div style={Styles.container}>Loading users...</div>;
  if (error) return <div style={Styles.container}>Error: {error}</div>;

  return (
    <div style={Styles.container}>
      <header style={Styles.header}>
        <h1 style={Styles.title}>Users End-to-End Example</h1>
        <p style={Styles.subtitle}>
          This page demonstrates a complete flow from the UI to the MongoDB database using Axios and
          Express.
        </p>
      </header>

      <form style={Styles.addForm} onSubmit={onSubmit}>
        <div style={Styles.inputGroup}>
          <label htmlFor="name" style={Styles.label}>
            Full Name
          </label>
          <input
            id="name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="John Doe"
            style={Styles.input}
          />
        </div>
        <div style={Styles.inputGroup}>
          <label htmlFor="email" style={Styles.label}>
            Email Address
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="john@example.com"
            style={Styles.input}
          />
        </div>
        <button type="submit" style={Styles.submitBtn}>
          Add User
        </button>
      </form>
      {submitError && <p style={Styles.errorText}>{submitError}</p>}

      <div style={Styles.userList}>
        {users.length === 0 ? (
          <p>No users found in the database. Add one above!</p>
        ) : (
          users.map((user) => (
            <div key={user._id} style={Styles.userCard}>
              <div>
                <h3 style={Styles.userInfoH3}>{user.name}</h3>
                <p style={Styles.userInfoP}>
                  {user.email} • Role: {user.role}
                </p>
              </div>
              <button onClick={() => handleDeleteUser(user._id)} style={Styles.deleteBtn}>
                Delete
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default UsersExamplePage;
