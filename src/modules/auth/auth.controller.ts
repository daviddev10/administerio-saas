import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { AuthService } from './auth.service';
import { CreateAuthDto } from './dto/create-auth.dto';
import { ApiBearerAuth, ApiConflictResponse, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { Public } from './decorators/public.decorator';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { CurrentUser } from './decorators/current-user.decorator';
import type { IJwtPayload } from './interfaces/jwt-payload.interface';
import { ForgotPasswordDto, ResetPasswordDto, VerifyEmailDto } from './dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) { }

  @Post('register')
  @Public()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Registrar un nuevo usuario',
    description:
      'Registra un usuario en el tenant actual (iglesia). ' +
      'El tenant se determina automáticamente por el subdominio.',
  })
  @ApiCreatedResponse({ description: 'Usuario registrado. Se enviará email de verificación.', })
  @ApiConflictResponse({ description: 'Ya existe un usuario con ese email en esta iglesia.', })
  register(@Body() dto: CreateAuthDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Iniciar sesión' })
  @ApiOkResponse({ description: 'Login exitoso. Retorna access y refresh tokens.' })
  @ApiUnauthorizedResponse({ description: 'Credenciales inválidas' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('refresh')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Renovar access token',
    description:
      'Genera un nuevo par de tokens usando el refresh token. ' +
      'El refresh token usado queda invalidado (rotación).',
  })
  @ApiOkResponse({ description: 'Tokens renovados exitosamente' })
  @ApiUnauthorizedResponse({ description: 'Refresh token inválido o expirado' })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Cerrar sesión',
    description: 'Invalida todos los refresh tokens activos del usuario.',
  })
  @ApiOkResponse({ description: 'Sesión cerrada exitosamente' })
  logout(@CurrentUser() user: IJwtPayload) {
    return this.authService.logout(user.sub);
  }

  @Post('verify-email')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Verificar email',
    description: 'Activa la cuenta usando el token recibido por email.',
  })
  @ApiOkResponse({ description: 'Email verificado exitosamente' })
  @ApiUnauthorizedResponse({ description: 'Token inválido o expirado' })
  verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.authService.verifyEmail(dto);
  }

  @Post('resend-verify-email')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Reenviar email de verificación',
    description: 'Genera un nuevo token y reenvía el email de verificación.',
  })
  @ApiOkResponse({ description: 'Email reenviado exitosamente' })
  resendVerifyEmail(@CurrentUser() user: IJwtPayload) {
    return this.authService.resendVerifyEmail(user.sub);
  }

  @Post('forgot-password')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Solicitar recuperación de contraseña',
    description:
      'Envía un email con enlace de reset. ' +
      'Siempre responde con el mismo mensaje para evitar enumeración de usuarios.',
  })
  @ApiOkResponse({ description: 'Email enviado si la cuenta existe' })
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  @Post('reset-password')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Restablecer contraseña',
    description: 'Cambia la contraseña usando el token recibido por email.',
  })
  @ApiOkResponse({ description: 'Contraseña restablecida exitosamente' })
  @ApiUnauthorizedResponse({ description: 'Token inválido o expirado' })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }
}
