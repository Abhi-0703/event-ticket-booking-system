import { request } from './client';
import type { AuthResult } from '../types/api';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export const authApi = {
  register(input: RegisterInput): Promise<AuthResult> {
    // A 401 here means "those credentials are wrong", not "your session expired",
    // so it must not trigger the global logout handler.
    return request('/api/auth/register', {
      method: 'POST',
      body: input,
      skipUnauthorizedHandler: true,
    });
  },

  login(input: LoginInput): Promise<AuthResult> {
    return request('/api/auth/login', {
      method: 'POST',
      body: input,
      skipUnauthorizedHandler: true,
    });
  },
};
