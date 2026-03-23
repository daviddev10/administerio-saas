# Church SaaS API — Contexto del Proyecto

## Descripción

SaaS multitenancy para la gestión integral de iglesias locales.
Cada iglesia (tenant) opera de forma completamente aislada con su propio
schema de base de datos.

---

## Stack tecnológico

- **Runtime**: Node.js 18+
- **Framework**: NestJS + TypeScript
- **ORM**: Prisma 5+ (multiSchema preview)
- **Base de datos**: PostgreSQL via Supabase Cloud (free tier)
- **Multitenancy**: Schema-per-tenant con AsyncLocalStorage
- **Auth**: JWT (access 15min + refresh 7d), argon2, speakeasy (2FA)
- **Email**: Resend + Nodemailer + Handlebars
- **Docs**: Swagger UI con login rápido personalizado
- **Package manager**: pnpm
- **Deploy**: Railway (backend) + Supabase (BD + storage)

---

## Decisiones arquitectónicas tomadas

| Decisión | Elección | Razón |
|----------|----------|-------|
| Multitenancy | Schema-per-tenant | Balance entre aislamiento y costo |
| Identificación tenant | Subdominio + header X-Tenant-Subdomain (dev) | Subdominio en prod, header en dev/Swagger |
| Hashing | argon2 | Más seguro que bcrypt contra ataques GPU |
| Validación env | Joi con @nestjs/config | Soporte nativo en NestJS |
| Refresh tokens | Almacenados como hash en BD | Permite invalidación y detección de robo |
| Delete | Soft delete (isActive: false) | Datos conservados, reversible |
| Super Admin | Tenant reservado 'admin' | Simple, sin refactorizar auth |
| Logger | Logger interno de NestJS | Suficiente para MVP sin dependencias extra |

---

## Estructura de carpetas actual
```
church-saas-api/
├── prisma/
│   ├── schema.prisma              # Schema completo (public + tenant_template)
│   └── migrations/                # Historial de migraciones (subir a git)
├── src/
│   ├── config/
│   │   ├── env.config.ts          # Namespaces tipados (app, database, jwt, mail, supabase)
│   │   ├── env.validation.ts      # Validación Joi al arrancar
│   │   ├── swagger.config.ts      # Swagger UI + panel login rápido
│   │   └── index.ts
│   ├── common/
│   │   ├── decorators/
│   │   │   ├── tenant.decorator.ts   # @CurrentTenant()
│   │   │   └── index.ts
│   │   └── middleware/
│   │       ├── tenant.middleware.ts  # Resuelve tenant por subdominio/header
│   │       └── index.ts
│   ├── database/
│   │   ├── prisma.service.ts          # PrismaClient schema public
│   │   ├── tenant-prisma.service.ts   # PrismaClient dinámico por tenant (caché)
│   │   ├── tenant-context.ts          # AsyncLocalStorage
│   │   ├── database.module.ts         # @Global()
│   │   └── index.ts
│   └── modules/
│       ├── auth/
│       │   ├── decorators/
│       │   │   ├── public.decorator.ts        # @Public()
│       │   │   ├── current-user.decorator.ts  # @CurrentUser()
│       │   │   ├── roles.decorator.ts         # @Roles()
│       │   │   └── index.ts
│       │   ├── dto/
│       │   │   ├── register.dto.ts
│       │   │   ├── login.dto.ts
│       │   │   ├── refresh-token.dto.ts
│       │   │   ├── verify-email.dto.ts
│       │   │   ├── forgot-password.dto.ts
│       │   │   ├── reset-password.dto.ts
│       │   │   ├── setup-2fa.dto.ts
│       │   │   ├── verify-2fa-login.dto.ts
│       │   │   ├── create-super-admin.dto.ts
│       │   │   ├── oauth-token.dto.ts
│       │   │   ├── update-profile.dto.ts
│       │   │   └── index.ts
│       │   ├── guards/
│       │   │   ├── jwt-auth.guard.ts   # Global en AppModule
│       │   │   ├── roles.guard.ts      # Global en AppModule
│       │   │   └── index.ts
│       │   ├── interfaces/
│       │   │   ├── jwt-payload.interface.ts   # IJwtPayload
│       │   │   └── index.ts
│       │   ├── strategies/
│       │   │   └── jwt.strategy.ts
│       │   ├── templates/
│       │   │   ├── verify-email.hbs
│       │   │   └── reset-password.hbs
│       │   ├── auth.controller.ts
│       │   ├── auth.service.ts
│       │   └── auth.module.ts
│       ├── mail/
│       │   ├── mail.module.ts    # @Global()
│       │   ├── mail.service.ts
│       │   └── index.ts
│       ├── tenant/
│       │   ├── dto/
│       │   │   ├── create-tenant.dto.ts
│       │   │   ├── update-tenant.dto.ts
│       │   │   └── index.ts
│       │   ├── tenant.controller.ts
│       │   ├── tenant.service.ts
│       │   └── tenant.module.ts
│       └── user/
│           ├── dto/
│           │   ├── create-user.dto.ts
│           │   ├── update-user.dto.ts
│           │   └── index.ts
│           ├── user.controller.ts
│           ├── user.service.ts
│           └── user.module.ts
├── .env                    # Variables de entorno (NO subir a git)
├── .env.example            # Template de variables (SÍ subir a git)
└── main.ts
```

---

## Schema de Prisma — resumen

### Schema PUBLIC (datos del SaaS)
```
Tenant          → iglesias registradas en el SaaS
Plan            → planes de suscripción
Subscription    → relación tenant-plan
```

### Schema TENANT_TEMPLATE (datos de cada iglesia)
```
User                    → usuarios con acceso al sistema
RefreshToken            → tokens de sesión activos
Member                  → miembros de la iglesia
MemberChild             → hijos de miembros
ServiceGroup            → grupos de servicio (Alabanza, Ujieres, etc.)
MemberGroupRole         → pivot Member ↔ ServiceGroup con función
Meeting                 → reuniones y eventos
MeetingGroup            → grupos asignados a una reunión
MeetingGroupAttendance  → asistencia por grupo en reunión
GeneralAttendance       → asistencia general de congregación
Cell                    → células (grupos de reunión)
CellMember              → miembros de una célula
CellSession             → sesiones de célula
CellSessionAttendance   → asistencia por sesión de célula
FinanceCategory         → categorías de ingresos/gastos
Transaction             → diezmos, ofrendas y gastos
TransactionAttachment   → comprobantes de gastos
```

### Enums
```
SubscriptionStatus  → ACTIVE, INACTIVE, CANCELLED, PAST_DUE
UserRole            → SUPER_ADMIN, CHURCH_ADMIN, SECRETARY
MemberLevel         → MEMBER, VOLUNTEER, LEADER, CO_PASTOR, PASTOR, DEACON, ELDER
MemberStatus        → ACTIVE, INACTIVE, VISITOR
MaritalStatus       → SINGLE, MARRIED, WIDOWED, DIVORCED
MeetingType         → WEEKLY, SPECIAL, YOUTH, PRAYER, OTHER
TransactionType     → TITHE, OFFERING, SPECIAL_OFFERING, EXPENSE
FinanceCategoryType → INCOME, EXPENSE
```

---

## Endpoints implementados

### Auth — `/api/v1/auth`

| Método | Ruta | Auth | Descripción |
|--------|------|------|-------------|
| POST | `/bootstrap/super-admin` | Público | Crear Super Admin (primera vez) |
| POST | `/register` | Público | Auto-registro de usuario |
| POST | `/login` | Público | Login con JWT |
| POST | `/refresh` | Público | Renovar tokens |
| POST | `/logout` | JWT | Cerrar sesión |
| GET  | `/me` | JWT | Ver perfil propio |
| PATCH | `/me` | JWT | Actualizar perfil/contraseña |
| POST | `/verify-email` | Público | Verificar email |
| POST | `/resend-verify-email` | JWT | Reenviar verificación |
| POST | `/forgot-password` | Público | Solicitar reset |
| POST | `/reset-password` | Público | Restablecer contraseña |
| POST | `/2fa/setup` | JWT | Iniciar setup 2FA |
| POST | `/2fa/confirm` | JWT | Activar 2FA |
| POST | `/2fa/verify` | Público | Verificar código 2FA en login |
| POST | `/2fa/disable` | JWT | Desactivar 2FA |

### Tenants — `/api/v1/tenants`

| Método | Ruta | Rol | Descripción |
|--------|------|-----|-------------|
| GET | `/` | SUPER_ADMIN | Listar tenants |
| POST | `/` | SUPER_ADMIN | Crear tenant |
| GET | `/:id` | SUPER_ADMIN | Ver detalle |
| PATCH | `/:id` | SUPER_ADMIN | Actualizar |
| DELETE | `/:id` | SUPER_ADMIN | Desactivar (soft) |
| PATCH | `/:id/activate` | SUPER_ADMIN | Reactivar |

### Users — `/api/v1/users`

| Método | Ruta | Rol | Descripción |
|--------|------|-----|-------------|
| GET | `/` | CHURCH_ADMIN | Listar usuarios del tenant |
| POST | `/` | CHURCH_ADMIN | Crear usuario |
| GET | `/:id` | CHURCH_ADMIN | Ver detalle |
| PATCH | `/:id` | CHURCH_ADMIN | Actualizar rol |
| DELETE | `/:id` | CHURCH_ADMIN | Desactivar (soft) |
| PATCH | `/:id/activate` | CHURCH_ADMIN | Reactivar |

---

## Flujo de onboarding
```
1. POST /auth/bootstrap/super-admin    → crea tenant 'admin' + Super Admin
2. POST /auth/login (subdomain: admin) → login como Super Admin
3. POST /tenants                       → crear primera iglesia
4. POST /users (subdomain: bethel)     → crear admin de la iglesia
5. POST /auth/login (subdomain: bethel)→ login como admin de iglesia
```

---

## Notas importantes para el desarrollo

### TenantPrismaService
- Usa `this.tenantPrisma.getClient()` en todos los servicios de dominio
- El cliente se resuelve automáticamente desde `AsyncLocalStorage`
- Si no hay contexto de tenant lanza un error claro

### Tipos en decoradores
- Siempre usar `import type { IJwtPayload }` en controladores
- Si no se usa `import type` TypeScript lanza error con `isolatedModules`

### Soft delete
- Nunca eliminar físicamente usuarios ni tenants
- Usar `isActive: false` + `RefreshToken.deleteMany()` al desactivar usuarios

### Swagger
- Todos los endpoints protegidos llevan `@ApiBearerAuth('JWT-auth')`
- Los endpoints públicos llevan `@Public()`
- El panel de login rápido usa `window.ui.preauthorizeApiKey('JWT-auth', token)`

### Emails
- Las plantillas `.hbs` están en `src/modules/auth/templates/`
- El `MailService` no relanza errores para no bloquear el flujo principal

### Provisionamiento de schemas
- **PENDIENTE para el final** — actualmente todos los tenants usan `tenant_template`
- El provisionamiento real clonará `tenant_template` al schema de cada iglesia
- No afecta el desarrollo de módulos — se implementa al finalizar todos los módulos

---

## Lo que falta implementar

### Paso 8 — MemberModule
**Ruta base**: `/api/v1/members`

Funcionalidades:
- CRUD completo de miembros
- Perfil: nombre, foto (Supabase Storage), fecha nacimiento, estado civil, ocupación
- Nivel espiritual: MEMBER, VOLUNTEER, LEADER, CO_PASTOR, PASTOR, DEACON, ELDER
- Estado: ACTIVE, INACTIVE, VISITOR
- Vinculación familiar: cónyuge (auto-referencia en Member) e hijos (MemberChild)
- Fechas: bautismo, ingreso a la iglesia
- Foto: upload a Supabase Storage (bucket por tenant)
- Filtros: por nivel, estado, grupo de servicio
- Notas internas

**Endpoints a implementar**:
```
GET    /members              → listar con filtros y paginación
POST   /members              → crear miembro
GET    /members/:id          → detalle completo con familia y grupos
PATCH  /members/:id          → actualizar datos
DELETE /members/:id          → desactivar (soft)
PATCH  /members/:id/activate → reactivar
POST   /members/:id/photo    → subir foto a Supabase Storage
```

**Dependencias**:
- `@supabase/supabase-js` → ya en el stack, implementar StorageModule
- `multer` → para recibir archivos en el controlador

---

### Paso 9 — StorageModule
**Ruta base**: `/api/v1/storage`

Funcionalidades:
- Wrapper sobre Supabase Storage SDK
- Bucket por tenant para aislamiento total
- Upload de fotos de miembros y documentos PDF
- Generación de URLs públicas y firmadas
- Eliminación de archivos

**Nota**: Implementar antes o junto con MemberModule porque los miembros necesitan foto.

---

### Paso 10 — ServiceGroupModule
**Ruta base**: `/api/v1/service-groups`

Funcionalidades:
- CRUD de grupos (Alabanza, Ujieres, Seguridad, etc.)
- Asignación de líder del grupo (debe ser un Member)
- Asignación de miembros con función por defecto
- Un miembro puede estar en múltiples grupos
- Tabla pivot: `MemberGroupRole`

**Endpoints a implementar**:
```
GET    /service-groups                        → listar grupos
POST   /service-groups                        → crear grupo
GET    /service-groups/:id                    → detalle con miembros
PATCH  /service-groups/:id                    → actualizar
DELETE /service-groups/:id                    → desactivar
POST   /service-groups/:id/members            → agregar miembro al grupo
DELETE /service-groups/:id/members/:memberId  → quitar miembro del grupo
PATCH  /service-groups/:id/leader             → asignar líder
```

---

### Paso 11 — MeetingModule
**Ruta base**: `/api/v1/meetings`

Funcionalidades:
- Programación de reuniones con anticipación
- Tipos: WEEKLY, SPECIAL, YOUTH, PRAYER, OTHER
- Eventos especiales tienen campos extra: `capacity`, `entryCost`
- Asignación de grupos de servicio a cada reunión
- Override de función por reunión (`functionOverride`)
- Asistencia doble:
  - Por grupo de servicio (`MeetingGroupAttendance`)
  - General de congregación (`GeneralAttendance`)

**Endpoints a implementar**:
```
GET    /meetings                                       → listar con filtros
POST   /meetings                                       → programar reunión
GET    /meetings/:id                                   → detalle con grupos
PATCH  /meetings/:id                                   → actualizar
DELETE /meetings/:id                                   → cancelar
POST   /meetings/:id/groups                            → asignar grupo
DELETE /meetings/:id/groups/:groupId                   → quitar grupo
POST   /meetings/:id/attendance/general                → registrar asistencia general
POST   /meetings/:id/groups/:groupId/attendance        → registrar asistencia del grupo
GET    /meetings/:id/attendance                        → reporte de asistencia
```

---

### Paso 12 — CellModule
**Ruta base**: `/api/v1/cells`

Funcionalidades:
- CRUD de células con datos fijos (nombre, líder, día habitual, lugar)
- Gestión de miembros de cada célula
- Registro de sesiones individuales con fecha y notas
- Asistencia por sesión

**Endpoints a implementar**:
```
GET    /cells                              → listar células
POST   /cells                             → crear célula
GET    /cells/:id                         → detalle con miembros
PATCH  /cells/:id                         → actualizar
DELETE /cells/:id                         → desactivar
POST   /cells/:id/members                 → agregar miembro
DELETE /cells/:id/members/:memberId       → quitar miembro
POST   /cells/:id/sessions                → registrar sesión
GET    /cells/:id/sessions                → listar sesiones
POST   /cells/:id/sessions/:sessionId/attendance → registrar asistencia
```

---

### Paso 13 — FinanceModule
**Ruta base**: `/api/v1/finance`

Funcionalidades:
- Categorías configurables por iglesia (INCOME/EXPENSE)
- Transacciones unificadas:
  - `TITHE` → diezmo personal (lleva `memberId`)
  - `OFFERING` → ofrenda general (sin `memberId`)
  - `SPECIAL_OFFERING` → ofrenda especial con concepto
  - `EXPENSE` → gasto con comprobante adjunto
- `meetingId` opcional (recolectado en reunión o transferencia)
- Moneda configurable por tenant
- Comprobantes adjuntos en Supabase Storage
- Reportes: mensual, anual, estado de diezmos por miembro

**Endpoints a implementar**:
```
GET    /finance/categories          → listar categorías
POST   /finance/categories          → crear categoría
PATCH  /finance/categories/:id      → actualizar categoría
GET    /finance/transactions        → listar con filtros (tipo, fecha, miembro)
POST   /finance/transactions        → registrar transacción
GET    /finance/transactions/:id    → detalle con adjuntos
PATCH  /finance/transactions/:id    → actualizar
DELETE /finance/transactions/:id    → eliminar (solo CHURCH_ADMIN)
POST   /finance/transactions/:id/attachments → subir comprobante
GET    /finance/reports/monthly     → reporte mensual ingresos vs gastos
GET    /finance/reports/annual      → reporte anual
GET    /finance/reports/tithes      → estado de diezmos por miembro
```

---

### Paso 14 — ReportModule (Dashboard)
**Ruta base**: `/api/v1/reports`

Funcionalidades:
- KPIs principales de la iglesia
- Total miembros activos/inactivos/visitantes
- Asistencia promedio por reunión
- Miembros por grupo de servicio
- Estado de diezmos (al día / debe N meses)
- Resumen financiero del mes
- Exportación a PDF con ReportLab (Python) o Puppeteer

---

### Paso 15 — Provisionamiento real de schemas (AL FINAL)

Una vez que todos los módulos estén completos y el schema `tenant_template`
sea definitivo, implementar el provisionamiento real:
```
Registrar iglesia nueva
        ↓
Crear schema iglesia_bethel en Postgres
        ↓
Ejecutar el SQL de tenant_template en iglesia_bethel
(copiar toda la estructura de tablas con pg_dump o SQL manual)
        ↓
iglesia_bethel tiene sus propias tablas independientes
```

**Estrategia**: usar `pg_dump --schema-only` del schema `tenant_template`
y ejecutarlo en el nuevo schema via `$executeRawUnsafe`.

---

### Pendientes transversales (implementar cuando sea necesario)

- **Rate limiting** en endpoints de auth (`@nestjs/throttler`)
- **Global Exception Filter** para respuestas de error consistentes
- **Response Interceptor** para formato uniforme `{data, message, statusCode}`
- **Health check** endpoint `GET /health` para Railway
- **Paginación** en todos los endpoints de listado
- **Filtros** en listados (por fecha, estado, tipo, etc.)

---

## Variables de entorno requeridas
```bash
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://...
JWT_ACCESS_SECRET=min_32_chars
JWT_REFRESH_SECRET=min_32_chars
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
MAIL_HOST=smtp.resend.com
MAIL_PORT=465
MAIL_USER=resend
MAIL_PASS=re_xxxx
MAIL_FROM=onboarding@resend.dev
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=xxx
BOOTSTRAP_SECRET=xxx
```

---

## Repositorios

- **Proyecto iglesia**: `church-saas-api` → desarrollo activo
- **Template base**: `nestjs-saas-base` → boilerplate reutilizable en GitHub

---

## Convenciones de código

- Interfaces con prefijo `I` → `IJwtPayload`
- DTOs con sufijo `Dto` → `CreateMemberDto`
- Siempre `import type` para interfaces en parámetros de métodos decorados
- Soft delete con `isActive: false` — nunca `delete` físico en usuarios/tenants
- Comentarios en los puntos críticos del código
- `select` explícito en todas las queries — nunca devolver `passwordHash` ni tokens
- Un barrel `index.ts` por carpeta de módulo