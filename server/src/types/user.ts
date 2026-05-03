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

export interface UserType {
  name: string;
  email: string;
  role: string;
  avatar?: string;
  nationality?: string;
  major?: string;
  roomAvatarUrl?: string;
  profile?: UserProfile;
  providers: UserProviders;
  createdAt: Date;
  lastLoginAt?: Date;
}
