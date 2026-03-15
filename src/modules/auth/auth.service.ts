import { ConflictException, Injectable, InternalServerErrorException, Logger, UnauthorizedException } from '@nestjs/common';
import { CreateAuthDto } from './dto/create-auth.dto';
import { TenantPrismaService } from 'src/database/tenant-prisma.service';
import { UserRole } from '@prisma/client';

import * as argon2 from 'argon2';
import { LoginDto } from './dto/login.dto';
import { tenantContext } from 'src/database/tenant-context';
import { IJwtPayload } from './interfaces/jwt-payload.interface';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    // Usamos TenantPrismaService porque los usuarios viven
    // en el schema del tenant, no en el schema public
    private readonly tenantPrisma: TenantPrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) { }

  async register(dto: CreateAuthDto) {
    const client = this.tenantPrisma.getClient();

    // Verificamos que el email no esté registrado en este tenant
    const usuarioExistente = await client.user.findUnique({
      where: { email: dto.email },
    });

    if (usuarioExistente) {
      throw new ConflictException(
        'Ya existe un usuario con este email',
      );
    }

    try {
      /**
       * Hasheamos la contraseña con argon2.
       * argon2 es más seguro que bcrypt porque es resistente
       * a ataques de GPU y memoria. La API es igual de simple.
       */
      const passwordHash = await argon2.hash(dto.password);

      /**
       * Generamos un token de verificación de email seguro.
       * Usamos crypto.randomBytes que genera bytes aleatorios
       * criptográficamente seguros.
       * Lo convertimos a hex para guardarlo como string.
       */
      const { randomBytes } = await import('crypto');
      const emailVerifyToken = randomBytes(32).toString('hex');

      // El token de verificación expira en 24 horas
      const emailVerifyExpires = new Date(
        Date.now() + 24 * 60 * 60 * 1000,
      );

      const user = await client.user.create({
        data: {
          email: dto.email,
          passwordHash,
          // El primer usuario de un tenant es CHURCH_ADMIN por defecto
          // Esto lo ajustaremos cuando tengamos el flujo completo de onboarding
          role: UserRole.CHURCH_ADMIN,
          emailVerifyToken,
          emailVerifyExpires,
        },
        // Nunca devolvemos el hash de la contraseña ni tokens sensibles
        select: {
          id: true,
          email: true,
          role: true,
          emailVerified: true,
          createdAt: true,
        },
      });

      this.logger.log(
        `Usuario registrado: ${user.email} (${user.role})`,
      );

      // TODO: Enviar email de verificación (lo implementamos en el siguiente paso)
      this.logger.debug(
        `Token de verificación generado para: ${user.email}`,
      );

      return {
        message:
          'Usuario registrado exitosamente. ' +
          'Por favor verifica tu email para activar tu cuenta.',
        user,
      };
    } catch (error) {
      if (error instanceof ConflictException) throw error;

      this.logger.error(
        `Error al registrar usuario: ${error.message}`,
        error.stack,
      );

      throw new InternalServerErrorException(
        'Ocurrió un error al registrar el usuario.',
      );
    }
  }

  async login(dto: LoginDto) {
    const client = this.tenantPrisma.getClient();

    // Obtenemos el contexto del tenant para incluirlo en el JWT
    const context = tenantContext.getStore()!;

    const user = await client.user.findUnique({
      where: { email: dto.email },
    });

    /**
     * Verificamos usuario y contraseña en el mismo bloque
     * y lanzamos el mismo error en ambos casos.
     * Esto evita revelar si el email existe o no (enumeración de usuarios).
     */
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    const passwordValido = await argon2.verify(
      user.passwordHash,
      dto.password,
    );

    if (!passwordValido) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    // Si tiene 2FA habilitado emitimos un token temporal
    // que solo permite acceder al endpoint de verificación 2FA
    if (user.twoFactorEnabled) {
      const temp2FAToken = await this.generarAccessToken(
        {
          sub: user.id,
          email: user.email,
          tenantId: context.tenantId,
          schemaName: context.schemaName,
          role: user.role,
          emailVerified: user.emailVerified,
          // false → aún no pasó el segundo factor
          twoFactorPassed: false,
        },
        // Token de corta duración para el flujo 2FA (5 minutos)
        '5m',
      );

      return {
        requires2FA: true,
        // Enviamos el token temporal para que el cliente
        // lo use en el endpoint POST /auth/2fa/verify
        tempToken: temp2FAToken,
      };
    }

    // Sin 2FA → emitimos los tokens definitivos
    const tokens = await this.generarTokens({
      sub: user.id,
      email: user.email,
      tenantId: context.tenantId,
      schemaName: context.schemaName,
      role: user.role,
      emailVerified: user.emailVerified,
      twoFactorPassed: true,
    });

    this.logger.log(`Login exitoso: ${user.email}`);

    return {
      requires2FA: false,
      ...tokens,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
      },
    };
  }
  private async generarAccessToken(payload: IJwtPayload, expiresIn?: string): Promise<string> {
    const options: JwtSignOptions = {
      secret: this.configService.get<string>('jwt.accessSecret')!,
      expiresIn: (expiresIn ?? this.configService.get<string>('jwt.accessExpiresIn')!) as any,
    }
    return this.jwtService.signAsync(payload as any, options);
  }

  private async generarRefreshToken(payload: IJwtPayload): Promise<string> {
    const options: JwtSignOptions = {
      secret: this.configService.get<string>('jwt.refreshSecret')!,
      expiresIn: this.configService.get<string>('jwt.refreshExpiresIn')! as any,
    }
    return this.jwtService.signAsync(payload as any, options);
  }

  /**
   * Genera el par de tokens (access + refresh) y guarda
   * el hash del refresh token en la BD para poder invalidarlo.
   */
  async generarTokens(
    payload: IJwtPayload,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const client = this.tenantPrisma.getClient();

    const [accessToken, refreshToken] = await Promise.all([
      this.generarAccessToken(payload),
      this.generarRefreshToken(payload),
    ]);

    // Guardamos el hash del refresh token en la BD.
    // Nunca guardamos el token en texto plano.
    const tokenHash = await argon2.hash(refreshToken);

    const refreshExpiresIn = this.configService.get<string>('jwt.refreshExpiresIn')!;

    // Calculamos la fecha de expiración del refresh token
    const diasExpiracion = parseInt(refreshExpiresIn.replace('d', ''));
    const expiresAt = new Date(
      Date.now() + diasExpiracion * 24 * 60 * 60 * 1000,
    );

    await client.refreshToken.create({
      data: {
        userId: payload.sub,
        tokenHash,
        expiresAt,
      },
    });

    return { accessToken, refreshToken };
  }
}
