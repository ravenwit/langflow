export interface AuthUser {
  id: string; // UUID
  email: string;
  displayName: string;
  isGuest: boolean;
  createdAt: string;
  lastLoginAt?: string;
  avatarUrl?: string;
}

export interface AuthSession {
  user: AuthUser;
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
}

export interface LoginCredentials {
  email: string;
  password?: string;
}

export interface SignUpCredentials {
  email: string;
  password?: string;
  displayName?: string;
}

export interface AuthError {
  message: string;
  code?: string;
  status?: number;
}
