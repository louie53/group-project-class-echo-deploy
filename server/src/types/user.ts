export interface EmailOtpProvider {
  enabled: boolean;
  linkedAt?: Date;
}

export interface GoogleProvider {
  googleId: string;
  linkedAt: Date;
}

export interface UserProviders {
  emailOtp: EmailOtpProvider;
  google?: GoogleProvider;
}

export interface UserType {
  name: string;
  email: string;
  role: string;
  avatar?: string;
  providers: UserProviders;
  createdAt: Date;
  lastLoginAt?: Date;
}
