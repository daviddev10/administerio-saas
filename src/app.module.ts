import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule } from '@nestjs/config';
import { appConfig, databaseConfig, envValidationSchema, jwtConfig, mailConfig, supabaseConfig } from './config';
import { DatabaseModule } from './database/database.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      // isGlobal: true → no necesitas importar ConfigModule
      // en cada módulo, está disponible en toda la app
      isGlobal: true,

      // Carga las variables del archivo .env
      envFilePath: '.env',

      // Los namespaces de configuración tipada
      load: [appConfig, databaseConfig, jwtConfig, mailConfig, supabaseConfig],

      // Joi valida al arrancar — si algo falla, el servidor no levanta
      validationSchema: envValidationSchema,

      validationOptions: {
        // allowUnknown: true → permite variables extra en .env sin que Joi las rechace
        allowUnknown: true,
        // abortEarly: false → muestra TODOS los errores de validación de una vez,
        // no solo el primero
        abortEarly: false,
      }
    }),
    DatabaseModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule { }
