import { ConflictException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';

function makeService() {
  const users = new Map<string, any>();
  const prisma = {
    user: {
      findUnique: jest.fn(async ({ where }: any) => {
        if (where.email) return users.get(where.email) ?? null;
        return [...users.values()].find((u) => u.id === where.id) ?? null;
      }),
      create: jest.fn(async ({ data }: any) => {
        const u = { id: 'u1', createdAt: new Date(), ...data };
        users.set(data.email, u);
        return u;
      }),
    },
  };
  const jwt = { signAsync: jest.fn(async () => 'signed.jwt.token') };
  const cooperatives = {
    createCooperative: jest.fn(async () => ({ id: 'c1', name: 'Coop' })),
  };
  const svc = new AuthService(
    prisma as never,
    jwt as never,
    cooperatives as never,
  );
  return { svc, prisma, jwt, cooperatives, users };
}

const signupDto = {
  name: 'Grace',
  email: 'Grace@Benue.NG',
  phone: '+2348030000123',
  password: 'harvest123',
  cooperativeName: 'Benue Cassava Union',
  state: 'Benue',
  lga: 'Makurdi',
};

describe('AuthService', () => {
  it('signup hashes the password, lowercases email, and returns a token + coop', async () => {
    const { svc, prisma } = makeService();
    const res = await svc.signup(signupDto);

    expect(res.token).toBe('signed.jwt.token');
    expect(res.user.email).toBe('grace@benue.ng'); // normalized
    expect((res.user as any).passwordHash).toBeUndefined(); // never leaked
    expect(res.cooperative).toEqual({ id: 'c1', name: 'Coop' });

    const created = prisma.user.create.mock.calls[0][0].data;
    expect(created.passwordHash).not.toBe('harvest123');
    expect(await bcrypt.compare('harvest123', created.passwordHash)).toBe(true);
  });

  it('signup rejects a duplicate email', async () => {
    const { svc } = makeService();
    await svc.signup(signupDto);
    await expect(svc.signup(signupDto as never)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('login succeeds with the correct password', async () => {
    const { svc } = makeService();
    await svc.signup(signupDto);
    const res = await svc.login({
      email: 'grace@benue.ng',
      password: 'harvest123',
    });
    expect(res.token).toBe('signed.jwt.token');
  });

  it('login rejects a wrong password', async () => {
    const { svc } = makeService();
    await svc.signup(signupDto);
    await expect(
      svc.login({ email: 'grace@benue.ng', password: 'nope' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('login rejects an unknown email', async () => {
    const { svc } = makeService();
    await expect(
      svc.login({ email: 'ghost@x.ng', password: 'whatever' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
