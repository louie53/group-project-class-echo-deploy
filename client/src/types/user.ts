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

export interface ProfilePrivacySettings {
  nicknameVisible: boolean;
  nationalityVisible: boolean;
  majorVisible: boolean;
}

export interface UserProfile {
  displayName?: string;
  major?: string;
  studyYear?: string;
  countryCode?: string;
  classroomAvatar?: string;
  privacy?: ProfilePrivacySettings;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  role: string;
  avatar?: string;
  profile?: UserProfile;
  providers: UserProviders;
  createdAt: string;
  lastLoginAt?: string;
  // Flat fields written by the mockup profile API (PATCH /api/mockup/profile).
  // Kept optional so existing flows that use the nested `profile` object stay valid.
  nationality?: string;
  major?: string;
  roomAvatarUrl?: string;
}
