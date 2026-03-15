import { IsString, IsNotEmpty, IsEmail, IsOptional, IsUrl, MinLength, MaxLength, Matches } from 'class-validator';

export class CreateTenantDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    name: string;

    /**
     * El subdominio solo puede contener letras minúsculas, números y guiones.
     * No puede empezar ni terminar con guión.
     * Ejemplos válidos:   bethel, iglesia-gracia, church-1
     * Ejemplos inválidos: Bethel, iglesia_gracia, -church
     */
    @IsString()
    @IsNotEmpty()
    @MinLength(3)
    @MaxLength(50)
    @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
        message:
            'El subdominio solo puede contener letras minúsculas, números y guiones. No puede empezar ni terminar con guión.',
    })
    subdomain: string;

    @IsEmail()
    @IsNotEmpty()
    email: string;

    @IsString()
    @IsOptional()
    @MaxLength(200)
    address?: string;

    @IsString()
    @IsOptional()
    @MaxLength(20)
    phone?: string;

    // Moneda por defecto USD, configurable por iglesia
    @IsString()
    @IsOptional()
    @MaxLength(3)
    currency?: string;

    @IsString()
    @IsOptional()
    timezone?: string;
}