# Lentea — Red Social Visual (Clon de Instagram)

Aplicación web full-stack estilo **Instagram** construida 100% con tecnologías Open Source y capas gratuitas permanentes (**Next.js App Router**, **TypeScript**, **Tailwind CSS**, **Drizzle ORM**, **Neon PostgreSQL Serverless**, **Vercel Blob** y **Vercel Hobby**).

## Características Principales
- **Feed principal + Historias 24 h**: Barra de historias efímeras con visor interactivo y feed cronológico inverso con *scroll* infinito mediante **paginación por cursor** (`(created_at DESC, id DESC)`).
- **Publicaciones con carrusel y editor fotográfico**: Hasta 5 imágenes por publicación, recorte por relación de aspecto (`1:1`, `4:5`, `1.91:1`) y 7 filtros fotográficos procesados en Canvas antes de subir.
- **Interacciones sociales completas**: *Likes* (botón y doble toque con animación), comentarios con respuestas anidadas (1 nivel), guardados (*bookmarks*), `#hashtags` y `@menciones` clicables.
- **Grafo social y privacidad**: Cuentas públicas y privadas (solicitudes `PENDING`/`ACCEPTED`), bloqueo bidireccional, listas de seguidores/seguidos y navegación en modo invitado para contenido público.
- **Explorar y buscador en vivo**: Búsqueda instantánea de `@cuentas` y `#hashtags`, tendencias y cuadrícula visual de 3 columnas.
- **Centro de actividad y panel de moderación (RBAC)**: Notificaciones internas, gestión de solicitudes de seguimiento y panel de moderación para roles `MODERATOR` y `ADMIN`.
- **UI/UX Responsive, Light/Dark Mode e i18n (ES/EN)**: Diseño *Mobile-First* con barra lateral en escritorio y barra inferior fija en móviles, modo diurno/nocturno persistente y traducción completa Español / Inglés.

## Seguridad (OWASP Top 10)
- **Carga segura de archivos**: Validación de *magic bytes* en servidor (solo JPEG, PNG y WebP; rechazo estricto de SVG/HTML/ejecutables), límite de 5 MB, nombres aleatorios UUID y eliminación de metadatos EXIF/GPS con `sharp`.
- **Prevención SQLi / XSS**: Consultas parametrizadas con Drizzle ORM, validación Zod en servidor, renderizado seguro sin `dangerouslySetInnerHTML` y validación estricta `https://` para enlaces externos.
- **Control de acceso (Anti-IDOR / RBAC)**: Validación centralizada de propiedad, privacidad de cuentas privadas y bloqueos bidireccionales en cada endpoint.
- **Cabeceras HTTP endurecidas**: `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Strict-Transport-Security` y `Permissions-Policy`.
- **Autenticación y anti-spam**: Contraseñas con `bcryptjs` (cost 12), sesiones en PostgreSQL con tokens HMAC-SHA256, cookies `HttpOnly`/`Secure`/`SameSite=Lax`, verificación CSRF de origen y *rate limiting* en PostgreSQL.

## Cuentas Demo (`npm run db:seed`)
| Usuario | Contraseña | Tipo / Rol |
| --- | --- | --- |
| `@camila.lens` | `Lentea2026!` | Pública (`USER`) |
| `@mateo.frames` | `Lentea2026!` | Pública (`USER`) |
| `@sofia.botanica` | `Lentea2026!` | Privada (`USER`) |
| `@valeria.studio` | `Lentea2026!` | Moderadora (`MODERATOR`) |
| `@admin.lentea` | `AdminLentea2026!` | Administradora (`ADMIN`) |

## Desarrollo Local
```bash
cp .env.example .env.local
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

## Pruebas y Calidad
```bash
npm run lint
npm run typecheck
npm run test:integration
npm run test:e2e
npm run security:audit
```
