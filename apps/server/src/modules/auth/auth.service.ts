import { PrismaClient, User } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { nanoid } from 'nanoid';
import { logger } from '../../utils/logger';

const log = logger.create('AuthService');

export interface AuthResult {
  user: Omit<User, 'password'>;
  token: string;
}

export class AuthService {
  private prisma: PrismaClient;
  private jwt: {
    sign: (payload: Record<string, unknown>, options?: { expiresIn?: string }) => string;
    verify: (token: string) => Record<string, unknown>;
  };

  constructor(
    prisma: PrismaClient,
    jwt: {
      sign: (payload: Record<string, unknown>, options?: { expiresIn?: string }) => string;
      verify: (token: string) => Record<string, unknown>;
    }
  ) {
    this.prisma = prisma;
    this.jwt = jwt;
  }

  /**
   * Register a new user with email and password.
   */
  async register(email: string, password: string, name?: string): Promise<AuthResult> {
    // Check if user exists
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new Error('Email already registered');
    }

    // Validate email format
    if (!this.isValidEmail(email)) {
      throw new Error('Invalid email format');
    }

    // Validate password strength
    if (password.length < 6) {
      throw new Error('Password must be at least 6 characters');
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await this.prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name: name || email.split('@')[0],
        provider: 'local',
      },
    });

    const token = this.generateToken(user.id, user.email);
    const userWithoutPassword = this.sanitizeUser(user);

    log.info(`User registered: ${email}`);
    return { user: userWithoutPassword, token };
  }

  /**
   * Login with email and password.
   */
  async login(email: string, password: string): Promise<AuthResult> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.password) {
      throw new Error('Invalid email or password');
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      throw new Error('Invalid email or password');
    }

    const token = this.generateToken(user.id, user.email);
    const userWithoutPassword = this.sanitizeUser(user);

    log.info(`User logged in: ${email}`);
    return { user: userWithoutPassword, token };
  }

  /**
   * Demo login: auto-create or return demo user.
   */
  async demoLogin(): Promise<AuthResult> {
    const demoEmail = 'demo@tlcr.local';

    let user = await this.prisma.user.findUnique({ where: { email: demoEmail } });

    if (!user) {
      const randomPassword = await bcrypt.hash('demo-password', 8);
      user = await this.prisma.user.create({
        data: {
          email: demoEmail,
          password: randomPassword,
          name: 'Demo User',
          provider: 'demo',
        },
      });
      log.info('Demo user created');
    }

    const token = this.generateToken(user.id, user.email);
    const userWithoutPassword = this.sanitizeUser(user);

    return { user: userWithoutPassword, token };
  }

  /**
   * Get user from a JWT token.
   */
  async getUserFromToken(token: string): Promise<Omit<User, 'password'> | null> {
    try {
      const payload = this.jwt.verify(token) as { userId: string; email: string };
      const user = await this.prisma.user.findUnique({ where: { id: payload.userId } });
      if (!user) return null;
      return this.sanitizeUser(user);
    } catch {
      return null;
    }
  }

  /**
   * Get user by ID.
   */
  async getUserById(userId: string): Promise<Omit<User, 'password'> | null> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) return null;
    return this.sanitizeUser(user);
  }

  private generateToken(userId: string, email: string): string {
    return this.jwt.sign({ userId, email }, { expiresIn: '30d' });
  }

  private sanitizeUser(user: User): Omit<User, 'password'> {
    const { password: _, ...rest } = user as User & { password: string | null };
    return rest;
  }

  private isValidEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }
}
