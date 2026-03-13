import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    // Controlamos los niveles de log según el entorno:
    // - Development → mostramos todo incluyendo verbose y debug
    // - Production  → solo errores, warnings y logs importantes
    logger:
      process.env.NODE_ENV === 'production'
        ? ['error', 'warn', 'log']
        : ['error', 'warn', 'log', 'verbose', 'debug'],
  });

  const configService = app.get(ConfigService);
  const port = configService.get<number>('app.port') ?? 3000;

  // Logger con contexto 'Bootstrap' para identificar
  // de dónde vienen estos mensajes al arrancar
  const logger = new Logger('ADMINISTERIO SAAS v1.0.0');

  // Prefijo global para todas las rutas → /api/v1/...
  app.setGlobalPrefix('api/v1');

  await app.listen(port, () => {
    logger.log(`🚀 Server running on port ${port}`);
    logger.log(`Environment: ${configService.get<string>('app.nodeEnv')}`);
  });
}
bootstrap();
