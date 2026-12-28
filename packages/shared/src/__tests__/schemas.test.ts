import { describe, expect, it } from 'vitest';
import { loginInput, registerInput } from '../schemas';

describe('account passwords', () => {
  const account = (password: string) => ({ email: 'mara@example.com', password });

  it('need at least 6 characters for a new account', () => {
    expect(registerInput.safeParse(account('abc123')).success).toBe(true);
    const short = registerInput.safeParse(account('abc12'));
    expect(short.success).toBe(false);
    expect(short.error?.issues[0]?.message).toBe('Use at least 6 characters');
  });

  it('are not measured when signing in', () => {
    expect(loginInput.safeParse(account('abc')).success).toBe(true);
  });
});
