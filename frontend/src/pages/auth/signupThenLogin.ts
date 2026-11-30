import type { LoginInput, LoginResult, SignupInput, User } from '@/types';

export interface SignupOutcome {
  user: User;
  // 바로 로그인까지 됐는지. 안 됐으면(로그인 시도 제한 등) 로그인 화면으로 보낸다
  loggedIn: boolean;
}

interface Deps {
  signup: (input: SignupInput) => Promise<User>;
  login: (input: LoginInput) => Promise<LoginResult>;
}

/**
 * 가입한 뒤 같은 이메일·비밀번호로 바로 로그인한다(가입 뒤 다시 입력하지 않게).
 * 가입은 됐는데 로그인만 실패하면 가입 실패로 보이지 않게 오류를 내지 않고 loggedIn: false를 돌려준다
 */
export async function signupThenLogin(
  input: SignupInput,
  { signup, login }: Deps,
): Promise<SignupOutcome> {
  const user = await signup(input);
  try {
    const result = await login({
      email: input.email,
      password: input.password,
    });
    return { user: result.user, loggedIn: true };
  } catch {
    return { user, loggedIn: false };
  }
}
