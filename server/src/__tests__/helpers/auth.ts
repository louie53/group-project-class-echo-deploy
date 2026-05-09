// Helper for auth-gated route tests. Bypasses the real /auth/register +
// /auth/login flow by signing a token directly with the project's own
// signJwt utility — keeps these tests focused on the route under test
// rather than auth plumbing.
import type { IUser } from '../../models/User';
import User from '../../models/User';
import { signJwt } from '../../utils/jwt';

interface UserOverrides {
  email?: string;
  name?: string;
}

interface TestUserBundle {
  user: IUser;
  token: string;
  authHeader: { Authorization: string };
}

export const createTestUserWithToken = async (
  overrides: UserOverrides = {}
): Promise<TestUserBundle> => {
  const email = overrides.email ?? `tester-${Date.now()}-${Math.random()}@example.com`;
  const name = overrides.name ?? 'Tester';

  const user = await User.create({ email, name });
  const token = signJwt({
    sub: String(user._id),
    email: user.email,
    name: user.name,
  });

  return {
    user,
    token,
    authHeader: { Authorization: `Bearer ${token}` },
  };
};
