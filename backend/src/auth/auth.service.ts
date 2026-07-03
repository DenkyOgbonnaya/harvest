import {
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { Cooperative, User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CooperativeService } from '../cooperative/cooperative.service';
import { LoginDto, SignupDto } from './dto';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly cooperatives: CooperativeService,
  ) {}

  /**
   * Combined signup: create the account, then register its first cooperative
   * (provisioning the Nomba pool account). Cooperative creation is best-effort —
   * if Nomba is unavailable the account is still created and the user can
   * register a cooperative from the dashboard.
   */
  async signup(dto: SignupDto) {
    const email = dto.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.create({
      data: { name: dto.name, email, phone: dto.phone, passwordHash },
    });

    let cooperative: Cooperative | null = null;
    try {
      cooperative = await this.cooperatives.createCooperative(user.id, {
        name: dto.cooperativeName,
        cacNumber: dto.cacNumber,
        state: dto.state,
        lga: dto.lga,
        contactPerson: dto.name,
        contactPhone: dto.phone,
        contactEmail: email,
      });
    } catch (err) {
      this.logger.error(
        `Signup for ${email}: cooperative provisioning failed: ${String(err)}`,
      );
    }

    return {
      token: await this.signToken(user),
      user: this.sanitize(user),
      cooperative,
    };
  }

  async login(dto: LoginDto) {
    const email = dto.email.toLowerCase().trim();
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return { token: await this.signToken(user), user: this.sanitize(user) };
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException();
    return this.sanitize(user);
  }

  private signToken(user: User): Promise<string> {
    return this.jwt.signAsync({ sub: user.id, email: user.email });
  }

  private sanitize(user: User) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      createdAt: user.createdAt,
    };
  }
}
