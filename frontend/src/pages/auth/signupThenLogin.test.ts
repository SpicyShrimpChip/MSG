import { describe, expect, it, vi } from 'vitest';
import type { SignupInput, User } from '@/types';
import { signupThenLogin } from './signupThenLogin';

const input = {
  email: 'new@example.com',
  name: '새 사용자',
  password: 'Passw0rd!',
  passwordConfirm: 'Passw0rd!',
} as SignupInput;
const user = { id: 1, email: 'new@example.com', name: '새 사용자' } as User;

describe('signupThenLogin', () => {
  it('가입한 이메일·비밀번호로 바로 로그인한다', async () => {
    const signup = vi.fn().mockResolvedValue(user);
    const login = vi.fn().mockResolvedValue({ accessToken: 't', user });
    await expect(signupThenLogin(input, { signup, login })).resolves.toEqual({
      user,
      loggedIn: true,
    });
    expect(login).toHaveBeenCalledWith({
      email: 'new@example.com',
      password: 'Passw0rd!',
    });
  });

  it('로그인만 실패하면 가입 오류로 보이지 않게 로그인 화면으로 보낼 결과를 준다', async () => {
    const signup = vi.fn().mockResolvedValue(user);
    const login = vi.fn().mockRejectedValue(new Error('429'));
    await expect(signupThenLogin(input, { signup, login })).resolves.toEqual({
      user,
      loggedIn: false,
    });
  });

  it('이메일 확인이 필요하면 로그인 화면으로 보낼 결과를 준다', async () => {
    const signup = vi.fn().mockResolvedValue(user);
    const login = vi
      .fn()
      .mockResolvedValue({ emailVerificationRequired: true });
    await expect(signupThenLogin(input, { signup, login })).resolves.toEqual({
      user,
      loggedIn: false,
    });
  });

  it('가입이 실패하면 로그인하지 않고 그 오류를 낸다', async () => {
    const error = new Error('이미 가입된 이메일이에요.');
    const signup = vi.fn().mockRejectedValue(error);
    const login = vi.fn();
    await expect(signupThenLogin(input, { signup, login })).rejects.toBe(error);
    expect(login).not.toHaveBeenCalled();
  });
});
