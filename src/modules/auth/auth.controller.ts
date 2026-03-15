import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { AuthService } from './auth.service';
import { CreateAuthDto } from './dto/create-auth.dto';
import { ApiConflictResponse, ApiCreatedResponse, ApiOperation } from '@nestjs/swagger';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) { }

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Registrar un nuevo usuario',
    description:
      'Registra un usuario en el tenant actual (iglesia). ' +
      'El tenant se determina automáticamente por el subdominio.',
  })
  @ApiCreatedResponse({
    description: 'Usuario registrado. Se enviará email de verificación.',
  })
  @ApiConflictResponse({
    description: 'Ya existe un usuario con ese email en esta iglesia.',
  })
  register(@Body() dto: CreateAuthDto) {
    return this.authService.register(dto);
  }
}
