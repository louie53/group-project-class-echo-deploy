export interface EmailOtpProvider {
  enabled: boolean;
  linkedAt?: string;
}

export interface GoogleProvider {
  googleId: string;
  linkedAt: string;
}

export interface UserProviders {
  emailOtp: EmailOtpProvider;
  google?: GoogleProvider;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  role: string;
  avatar?: string;
  nationality?: string;
  major?: string;
  roomAvatarUrl?: string;
  providers: UserProviders;
  createdAt: string;
  lastLoginAt?: string;
}
