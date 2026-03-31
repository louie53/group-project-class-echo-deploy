import { useState } from 'react';
import { useUsers } from '../hooks/useUsers';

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

  if (loading) return <div className="max-w-[800px] mx-auto text-gray-700">Loading users...</div>;
  if (error) return <div className="max-w-[800px] mx-auto text-red-600">Error: {error}</div>;

  return (
    <div className="max-w-[800px] mx-auto">
      <header className="border-b border-gray-200 pb-6 mb-6">
        <h1 className="text-2xl font-bold text-gray-900 m-0 mb-2">Users End-to-End Example</h1>
        <p className="text-gray-500 m-0">
          This page demonstrates a complete flow from the UI to the MongoDB database using Axios and
          Express.
        </p>
      </header>

      <form
        className="bg-white p-6 rounded-lg shadow-sm border border-gray-100 mb-8 flex gap-4 items-end"
        onSubmit={onSubmit}
      >
        <div className="flex flex-col gap-2 flex-1">
          <label htmlFor="name" className="text-sm font-medium text-gray-700">
            Full Name
          </label>
          <input
            id="name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="John Doe"
            className="px-3 py-2.5 border border-gray-300 rounded-md text-sm outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent transition-all"
          />
        </div>
        <div className="flex flex-col gap-2 flex-1">
          <label htmlFor="email" className="text-sm font-medium text-gray-700">
            Email Address
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="john@example.com"
            className="px-3 py-2.5 border border-gray-300 rounded-md text-sm outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent transition-all"
          />
        </div>
        <button
          type="submit"
          className="bg-blue-600 text-white border-none px-5 py-2.5 rounded-md font-medium cursor-pointer h-[42px] transition-colors duration-200 hover:bg-blue-700 shadow-sm"
        >
          Add User
        </button>
      </form>
      {submitError && <p className="text-red-600 -mt-5 mb-5 text-sm font-medium">{submitError}</p>}

      <div className="grid gap-4">
        {users.length === 0 ? (
          <p className="text-gray-500 text-center py-8 bg-gray-50 rounded-lg border border-dashed border-gray-200">
            No users found in the database. Add one above!
          </p>
        ) : (
          users.map((user) => (
            <div
              key={user._id}
              className="bg-white p-5 rounded-lg shadow-sm flex justify-between items-center border border-gray-200 transition-colors hover:border-blue-200"
            >
              <div>
                <h3 className="m-0 mb-1 text-base font-semibold text-gray-900">{user.name}</h3>
                <p className="m-0 text-gray-500 text-sm">
                  {user.email} • Role:{' '}
                  <span className="font-medium text-gray-700">{user.role}</span>
                </p>
              </div>
              <button
                onClick={() => handleDeleteUser(user._id)}
                className="bg-red-50 text-red-600 border border-red-100 px-3 py-2 rounded-md font-medium text-sm cursor-pointer transition-colors duration-200 hover:bg-red-100 hover:text-red-700 hover:border-red-200"
              >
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
