import { Controller, Get, Post, Body, HttpStatus, HttpCode } from '@nestjs/common';
import { TenantService } from './tenant.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { ApiConflictResponse, ApiCreatedResponse, ApiOkResponse } from '@nestjs/swagger';

@Controller('tenants')
export class TenantController {
  constructor(private readonly tenantService: TenantService) { }

  /**
   * @summary Registrar una nueva iglesia
   * @description Crea el tenant en la BD y provisiona su schema en Postgres. Solo accesible por el Super Admin.
   */
  @Post()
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
  findAll() {
    return this.tenantService.findAll();
  }
}
