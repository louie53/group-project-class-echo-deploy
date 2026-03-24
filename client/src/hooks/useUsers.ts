import { useState, useEffect, useCallback } from 'react';
import { fetchUsers, createUser, deleteUser } from '../services/userService';
import { type User } from '../types';

export const useUsers = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    try {
      setLoading(true);
      const data = await fetchUsers();
      setUsers(data);
      setError(null);
    } catch (err: unknown) {
      // Notice how we perfectly extract the cleanly thrown error from the interceptor
      setError(err instanceof Error ? err.message : 'An error occurred fetching users');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleCreateUser = async (name: string, email: string) => {
    try {
      const newUser = await createUser({ name, email });
      setUsers((prev) => [newUser, ...prev]);
      return { success: true };
    } catch (err: unknown) {
      // Passes the clean standard error message back to the UI component
      return {
        success: false,
        message: err instanceof Error ? err.message : 'Error creating user',
      };
    }
  };

  const handleDeleteUser = async (id: string) => {
    try {
      await deleteUser(id);
      setUsers((prev) => prev.filter((user) => user._id !== id));
      return { success: true };
    } catch (err: unknown) {
      return {
        success: false,
        message: err instanceof Error ? err.message : 'Error deleting user',
      };
    }
  };

  return { users, loading, error, refreshUsers: loadUsers, handleCreateUser, handleDeleteUser };
};
