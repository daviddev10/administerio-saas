import { ConflictException, Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { CreateAuthDto } from './dto/create-auth.dto';
import { TenantPrismaService } from 'src/database/tenant-prisma.service';
import { UserRole } from '@prisma/client';

import * as argon2 from 'argon2';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    // Usamos TenantPrismaService porque los usuarios viven
    // en el schema del tenant, no en el schema public
    private readonly tenantPrisma: TenantPrismaService,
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
}
