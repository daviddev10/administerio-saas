import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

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
  const port = configService.get<number>('app.port')!;
  const nodeEnv = configService.get<string>('app.nodeEnv');

  // Prefijo global para todas las rutas → /api/v1/...
  app.setGlobalPrefix('api/v1');

  // Solo habilitamos Swagger en desarrollo
  // En producción no queremos exponer la documentación de la API
  if (nodeEnv !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Administerio SaaS API')
      .setDescription('API para la gestión integral de iglesias locales')
      .setVersion('1.0')
      /**
       * Agregamos X-Tenant-Subdomain como header global.
       * Swagger mostrará un campo en cada endpoint para enviarlo.
       * En producción este header se ignora y se usa el subdominio real.
       */
      .addGlobalParameters({
        in: 'header',
        name: 'X-Tenant-Subdomain',
        schema: { type: 'string', example: 'casadeoracion' },
        description:
          'Solo en desarrollo. Subdominio del tenant a usar. ' +
          'En producción se resuelve automáticamente por el subdominio del Host.',
        required: false,
      })
      // Definimos el esquema de autenticación JWT que usaremos más adelante.
      // El botón "Authorize" en Swagger pedirá el Bearer token
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Ingresa el JWT access token',
        },
        // Este nombre 'JWT-auth' lo usaremos en los decoradores
        // @ApiBearerAuth('JWT-auth') de cada controlador protegido
        'JWT-auth',
      )
      .build();

    const document = SwaggerModule.createDocument(app, config);

    // Swagger disponible en http://localhost:3000/swagger
    SwaggerModule.setup('swagger', app, document, {
      swaggerOptions: {
        // Persiste el token entre recargas de página
        persistAuthorization: true,
      },
    });
  }

  // Logger con contexto 'Bootstrap' para identificar
  // de dónde vienen estos mensajes al arrancar
  const logger = new Logger('ADMINISTERIO SAAS v1.0.0');

  await app.listen(port, () => {
    logger.log(`🚀 Server running on port ${port}`);
    logger.log(`Environment: ${nodeEnv}`);
    if (nodeEnv !== 'production') {
      logger.log(`Swagger docs en: http://localhost:${port}/swagger`);
    }
  });
}
bootstrap();
