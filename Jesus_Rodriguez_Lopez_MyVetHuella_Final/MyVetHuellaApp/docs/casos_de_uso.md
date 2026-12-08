# Casos de uso

![Diagrama de casos de uso](img/casos_de_uso.png)

| Actor | Caso de uso | Resultado |
|---|---|---|
| Todos | Iniciar / cerrar sesión | Se crea o destruye la sesión del servidor |
| Todos | Personalizar ajustes | Tema, color y tamaño de botones guardados por usuario |
| Cliente | Gestionar mis mascotas | Alta, edición y baja de sus mascotas |
| Cliente | Consultar disponibilidad | Franjas libres y ocupadas de un día |
| Cliente | Solicitar cita | Cita en estado *pendiente* |
| Cliente | Gestionar mis citas | Cancelar (libera la franja) o eliminar canceladas |
| Cliente | Ver historial | Visitas completadas con su resumen, filtradas por categoría |
| Cliente | Ver datos de la clínica | Contacto, horario, mapa y llamada a urgencias |
| Empleado | Gestionar agenda | Confirmar, completar con resumen o cancelar citas |
| Empleado | Consultar usuarios y mascotas | Usuario → mascotas → ficha |
| Empleado | Registrar mascotas y vacunación | Alta y edición de fichas, estado de vacunación |
| Jefe | Ver actividad global | Contadores de citas sin datos de clientes |
| Jefe | Gestionar plantilla y turnos | Cambiar «trabajando» / «descanso» |
| Jefe | Planificar descansos | Calendario semanal de descansos |
| Jefe | Consultar servicios y tarifas | Listado de precios |
| Jefe | Actuar también como empleado | Habilita agenda y usuarios en su menú |

## Ciclo de vida de una cita
`pendiente → confirmada → completada` (el personal escribe el resumen al completar) y, desde *pendiente* o *confirmada*, `→ cancelada`. Una cita cancelada libera su franja; solo el cliente puede eliminar de su listado las canceladas.
