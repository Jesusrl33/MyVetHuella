# Modelo de datos

![Modelo entidad-relación](img/modelo_er.png)

Script completo: `sql/schema.sql` (estructura) y `sql/seed.sql` (datos de ejemplo). Motor InnoDB, codificación `utf8mb4`.

| Tabla | Descripción | Claves |
|---|---|---|
| `usuarios` | Clientes, empleados y jefe. Contraseña cifrada con bcrypt | PK `id`; único `email` |
| `mascotas` | Animales de cada cliente, con estado de vacunación | FK `cliente_id` → usuarios (CASCADE) |
| `servicios` | Catálogo de servicios con duración y precio | PK `id` |
| `citas` | Citas con estado, tipo de visita, notas y resumen | FK cliente, mascota (CASCADE), servicio (RESTRICT), empleado (SET NULL); único `slot_activo` |
| `descansos` | Días de descanso de cada empleado | FK `empleado_id` (CASCADE); único (empleado, fecha) |
| `clinica` | Datos de la clínica (una fila) | PK `id` |

## Decisiones de diseño
- **Una cita activa por franja en toda la clínica.** La columna generada `slot_activo` vale `NULL` si la cita está cancelada, de modo que el índice único impide dobles reservas incluso con peticiones simultáneas (probado en la prueba T14) y libera la franja al cancelar.
- **Borrado de una mascota** elimina también su historial (CASCADE), por lo que la API lo impide mientras tenga citas pendientes o confirmadas.
- **No se puede borrar un servicio con citas** (RESTRICT), para no perder el histórico.
- **Simplificación asumida:** las franjas son por clínica, no por veterinario. Para el Sprint 2 se puede añadir `empleado_id` al índice único.
