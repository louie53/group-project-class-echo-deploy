import { useState } from 'react';
import { useUsers } from '../hooks/useUsers';
import styles from './UsersExamplePage.module.css';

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

  if (loading) return <div className={styles.container}>Loading users...</div>;
  if (error) return <div className={styles.container}>Error: {error}</div>;

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1 className={styles.title}>Users End-to-End Example</h1>
        <p className={styles.subtitle}>
          This page demonstrates a complete flow from the UI to the MongoDB database using Axios and
          Express.
        </p>
      </header>

      <form className={styles.addForm} onSubmit={onSubmit}>
        <div className={styles.inputGroup}>
          <label htmlFor="name">Full Name</label>
          <input
            id="name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="John Doe"
          />
        </div>
        <div className={styles.inputGroup}>
          <label htmlFor="email">Email Address</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="john@example.com"
          />
        </div>
        <button type="submit" className={styles.submitBtn}>
          Add User
        </button>
      </form>
      {submitError && (
        <p style={{ color: 'red', marginTop: '-20px', marginBottom: '20px' }}>{submitError}</p>
      )}

      <div className={styles.userList}>
        {users.length === 0 ? (
          <p>No users found in the database. Add one above!</p>
        ) : (
          users.map((user) => (
            <div key={user._id} className={styles.userCard}>
              <div className={styles.userInfo}>
                <h3>{user.name}</h3>
                <p>
                  {user.email} • Role: {user.role}
                </p>
              </div>
              <button onClick={() => handleDeleteUser(user._id)} className={styles.deleteBtn}>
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
