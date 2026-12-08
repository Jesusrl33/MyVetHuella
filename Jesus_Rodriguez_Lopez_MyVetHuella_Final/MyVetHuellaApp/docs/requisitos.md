# Requisitos de MyVetHuella (Sprint 1)

## Requisitos funcionales
| Id | Requisito | Rol | Estado |
|---|---|---|---|
| RF-01 | Iniciar y cerrar sesión con correo y contraseña | Todos | Hecho |
| RF-02 | Menú y vistas distintas según el rol (cliente, empleado, jefe) | Todos | Hecho |
| RF-03 | Registrar, editar y eliminar mis mascotas | Cliente | Hecho |
| RF-04 | Consultar la ficha de una mascota (edad, especie, raza, vacunación) | Cliente, personal | Hecho |
| RF-05 | Consultar franjas libres/ocupadas de un día sin ver datos de otros clientes | Cliente | Hecho |
| RF-06 | Solicitar una cita (mascota, servicio, fecha, hora, tipo de consulta) | Cliente | Hecho |
| RF-07 | Ver, cancelar y eliminar mis citas | Cliente | Hecho |
| RF-08 | Ver próximas citas, historial por categoría y resumen de cada visita | Cliente | Hecho |
| RF-09 | Ver datos de la clínica, mapa y llamar a urgencias | Cliente | Hecho |
| RF-10 | Gestionar la agenda: confirmar, completar (con resumen) y cancelar citas | Empleado | Hecho |
| RF-11 | Consultar usuarios (clientes) y sus mascotas; editar fichas y vacunación | Empleado | Hecho |
| RF-12 | Registrar mascotas para un cliente | Empleado | Hecho |
| RF-13 | Ver contadores globales de citas sin nombres de clientes | Jefe | Hecho |
| RF-14 | Ver la plantilla y cambiar entre «trabajando» y «descanso» | Jefe | Hecho |
| RF-15 | Planificar y consultar el calendario semanal de descansos | Jefe | Hecho |
| RF-16 | Consultar servicios y tarifas | Jefe | Hecho |
| RF-17 | «Actuar también como empleado» para usar agenda y usuarios | Jefe | Hecho |
| RF-18 | Personalizar tema, color de acento y tamaño de botones (por usuario) | Todos | Hecho |
| RF-19 | Historial clínico completo (tratamientos, pruebas, adjuntos) | Personal | Sprint 2 |
| RF-20 | Notificaciones y recordatorios de cita | Cliente | Sprint 2 |

## Requisitos no funcionales
| Id | Requisito | Cómo se cumple |
|---|---|---|
| RNF-01 | Uso cómodo en móvil, tablet y ordenador | Diseño mobile-first, controles de 48 px, barra inferior en móvil |
| RNF-02 | Contraseñas nunca en texto plano | Cifrado con bcrypt; migración automática de contraseñas antiguas |
| RNF-03 | La identidad no se fía del navegador | Sesión en el servidor (cookie `httpOnly`, `sameSite=lax`); permisos por rol en cada ruta |
| RNF-04 | Privacidad entre perfiles | Cliente solo ve lo suyo; jefe sin nombres de clientes; disponibilidad solo con horas |
| RNF-05 | Integridad de datos | Claves foráneas; índice único que impide dos citas activas en la misma franja |
| RNF-06 | Protección frente a inyección SQL y XSS | Consultas con parámetros; el texto se escapa antes de mostrarse |
| RNF-07 | Soporte de acentos y eñes | MariaDB y conexión en `utf8mb4`; scripts SQL con `SET NAMES utf8mb4` |
| RNF-08 | Protección frente a fuerza bruta | Bloqueo temporal tras 5 intentos fallidos por correo |
| RNF-09 | Accesibilidad básica | Foco visible, etiquetas en formularios, `aria-label`, respeta `prefers-reduced-motion` |
| RNF-10 | Mantenibilidad y pruebas | API documentada, 23 pruebas automáticas, scripts SQL reproducibles |
