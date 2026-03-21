import { Controller, Get, Post, Body, HttpStatus, HttpCode } from '@nestjs/common';
import { TenantService } from './tenant.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { ApiBearerAuth, ApiConflictResponse, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('Tenants')
// ApiBearerAuth → indica a Swagger que estos endpoints requieren JWT
@ApiBearerAuth('JWT-auth')
@Controller('tenants')
export class TenantController {
  constructor(private readonly tenantService: TenantService) { }

  /**
   * @summary Registrar una nueva iglesia
   * @description Crea el tenant en la BD y provisiona su schema en Postgres. Solo accesible por el Super Admin.
   */
  @Post()
  @Roles(UserRole.SUPER_ADMIN)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreatedResponse({ description: 'Iglesia registrada exitosamente' })
  @ApiConflictResponse({ description: 'El subdominio ya está en uso' })
  create(@Body() dto: CreateTenantDto) {
    return this.tenantService.create(dto);
  }

  /**
   * @summary Listar todas las iglesias
   * @description Retorna todas las iglesias registradas en el SaaS.
   */
  @Get()
  @Roles(UserRole.SUPER_ADMIN)
  findAll() {
    return this.tenantService.findAll();
  }
}
