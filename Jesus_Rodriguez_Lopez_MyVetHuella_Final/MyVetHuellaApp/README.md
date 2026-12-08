# MyVetHuella

Aplicación web de gestión y reserva de citas para clínicas veterinarias, con tres roles (cliente, empleado y jefe). Proyecto fin de grado, **Sprint 1**.

**Pila:** Node.js · Express · MariaDB (utf8mb4) · HTML, CSS y JavaScript sin librerías de interfaz.

## Funciones principales
- **Cliente:** gestiona sus mascotas (alta, edición, baja y ficha con vacunación), consulta franjas libres, solicita, cancela y elimina citas, ve su historial con el resumen de cada visita y los datos de la clínica (mapa, llamada de urgencias).
- **Empleado:** agenda de citas (confirmar, completar con resumen, cancelar), consulta de usuarios y mascotas, edición de fichas y vacunación.
- **Jefe:** contadores globales sin nombres de clientes, plantilla y turnos, calendario de descansos, servicios y tarifas, y el interruptor «Actuar también como empleado».
- **Para todos:** tema claro/oscuro, color de acento y tamaño de botones personalizables (por usuario), diseño táctil mobile-first.

## Requisitos
- Node.js 18 o superior
- MariaDB 10.3 o superior (XAMPP actual sirve)

## Instalación
1. **Dependencias:** `npm install`
2. **Configuración:** copia `.env.example` como `.env` y ajusta los datos de tu base (en XAMPP, usuario `root` sin contraseña).
3. **Base de datos:** arranca MySQL en XAMPP e importa, en este orden, `sql/schema.sql` y `sql/seed.sql` (phpMyAdmin → pestaña *Importar*, o `mariadb -u root < sql/schema.sql`). Para empezar de cero: `DROP DATABASE myvethuella;` y vuelve a importar.
4. **Arrancar:** `npm start` y abre http://localhost:3000

## Usuarios de prueba (contraseña `1234`)
| Rol | Correo |
|---|---|
| Cliente | cliente@myvethuella.com (también ana@… y carlos@…) |
| Empleado | vet@myvethuella.com (también pablo@…) |
| Jefe | jefe@myvethuella.com |

La pantalla de inicio de sesión incluye accesos rápidos para los tres roles.

## Estructura
```
server.js            Servidor Express (sesión, estáticos, API)
config/db.js         Pool de conexiones a MariaDB
routes/api.js        API REST
public/              Interfaz (index, dashboard, css/styles.css, js/app.js, js/tema.js)
sql/                 schema.sql (estructura) y seed.sql (datos de ejemplo)
tests/api.test.js    Pruebas automáticas de la API
docs/                Requisitos, casos de uso, modelo de datos, planificación y pruebas
```

## API (resumen)
Toda la API, salvo `login` y `health`, exige sesión. La identidad sale siempre de la sesión del servidor.

| Método y ruta | Quién | Descripción |
|---|---|---|
| `POST /api/login` · `POST /api/logout` · `GET /api/sesion` | Todos | Acceso y sesión |
| `GET /api/servicios` · `GET /api/clinica` · `GET /api/disponibilidad?fecha=` | Con sesión | Datos generales; la disponibilidad solo devuelve horas |
| `GET /api/citas` | Cliente, personal | Las del cliente, o la agenda del personal |
| `POST /api/citas` | Cliente | Solicitar cita (409 si la franja está ocupada) |
| `PATCH /api/citas/:id/cancelar` · `DELETE /api/citas/:id` | Cliente (dueño) | Cancelar / eliminar cancelada |
| `PATCH /api/citas/:id/estado` | Personal | Confirmar, completar (con resumen) o cancelar |
| `GET /api/mascotas` · `POST` · `PUT /:id` · `DELETE /:id` | Cliente (las suyas), personal | CRUD de mascotas |
| `GET /api/duenos` | Personal | Clientes con su número de mascotas |
| `GET /api/jefe/resumen` · `.../calendario` · `POST .../descansos` · `PATCH .../empleados/:id/estado` · `PATCH .../modo-empleado` | Jefe | Panel directivo |

## Pruebas
`npm test` ejecuta 23 pruebas de la API. Necesitan la base de datos con `schema.sql` y `seed.sql` cargados. Detalle en `docs/pruebas.md`.

## Seguridad
Contraseñas con bcrypt (las antiguas en texto plano se cifran al entrar), sesión `httpOnly` en el servidor, permisos por rol en cada ruta, consultas con parámetros, texto escapado en la interfaz y bloqueo tras 5 intentos fallidos.

## Limitaciones conocidas (previstas para el Sprint 2)
- Las sesiones se guardan en la memoria del servidor: se pierden al reiniciarlo. Para producción, usar un almacén persistente y HTTPS (`NODE_ENV=production`).
- No hay registro público de usuarios ni recuperación de contraseña.
- Historial clínico completo, adjuntos y recordatorios quedan para la segunda entrega.
- Mas implementaciones segun necesidad y como se me valore el proyecto + recomendaciones 
