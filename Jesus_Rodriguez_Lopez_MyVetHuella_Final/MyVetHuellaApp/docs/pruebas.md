# Plan de pruebas

## 1. Pruebas automáticas de la API (`npm test`)
Se ejecutan contra una base MariaDB real con `schema.sql` y `seed.sql` cargados. **Resultado de la última ejecución: 23 de 23 superadas** (MariaDB 10.11, Node 22).

| Id | Prueba | Resultado |
|---|---|---|
| T01 | Login correcto devuelve usuario y cookie, sin contraseña | Superada |
| T02 | Contraseña incorrecta devuelve 401 | Superada |
| T03 | Tras 5 fallos seguidos se bloquea el correo (429) | Superada |
| T04 | Contraseñas cifradas; una en texto plano se migra al entrar | Superada |
| T05 | Sin sesión, la API privada devuelve 401 | Superada |
| T06 | Cerrar sesión invalida la cookie | Superada |
| T07 | El cliente no accede a rutas de jefe ni del personal (403) | Superada |
| T08 | El cliente solo ve sus mascotas aunque pida las de otro | Superada |
| T09 | La disponibilidad solo devuelve horas, sin datos de clientes | Superada |
| T10 | El jefe no ve citas salvo en modo empleado | Superada |
| T11 | El jefe ve el resumen; el cliente no puede cambiar turnos | Superada |
| T12 | Crear cita y validar fecha pasada, fecha inexistente, franja y mascota ajena | Superada |
| T13 | Franja ocupada devuelve 409 | Superada |
| T14 | Tres reservas simultáneas de la misma franja: solo una se acepta | Superada |
| T15 | Ciclo completo: confirmar, completar con resumen, verlo el cliente | Superada |
| T16 | Otro empleado no puede tocar una cita asignada | Superada |
| T17 | El cliente cancela la suya (libera la franja) y no la de otros | Superada |
| T18 | Solo se eliminan citas canceladas y propias | Superada |
| T19 | El cliente registra una mascota; validación de datos | Superada |
| T20 | Edición: dueño sí, otro cliente no; vacunación solo el personal | Superada |
| T21 | El personal registra una mascota para un cliente | Superada |
| T22 | No se elimina una mascota con citas activas; sin ellas, sí | Superada |
| T23 | El jefe marca y quita un descanso | Superada |

Además se detectó y corrigió un error real de codificación: al importar `seed.sql` con el cliente de línea de comandos, las tildes se guardaban doblemente codificadas. Los scripts incluyen ahora `SET NAMES utf8mb4`.

## 2. Verificación de la interfaz con navegador simulado
Recorrido de los tres roles con todas sus secciones, alta/edición/baja de mascota, cancelación de cita, confirmación y cierre de visita con resumen, y modo empleado del jefe. Sin errores de JavaScript. *No sustituye a la prueba visual en un navegador real.*

## 3. Pruebas manuales en navegador (rellenar)
| Id | Prueba | Dispositivo | Resultado esperado | Resultado obtenido |
|---|---|---|---|---|
| M01 | Aspecto del login y de los accesos rápidos | Móvil | Se ve completo, sin desbordes | |
| M02 | Barra inferior flotante de cada rol | Móvil | 3 botones, el activo resaltado, no tapa contenidos | |
| M03 | El aviso verde desaparece solo y no bloquea botones | Móvil | Se oculta a los 3,5 s o al tocarlo | |
| M04 | Modo oscuro gris neutro y reseteo al volver al login | Móvil y PC | Login siempre claro; cada usuario conserva sus ajustes | |
| M05 | Ajustes: color, tamaño de botones y restablecer | Móvil | Cambios inmediatos | |
| M06 | Mapa y botones de Google Maps en «Mi clínica» | PC | Mapa de Sevilla; los botones abren Google Maps | |
| M07 | Llamada de emergencia y enlaces tel: / mailto: | Móvil | Abre el marcador / el correo | |
| M08 | Fondo animado y `prefers-reduced-motion` | PC | Animación suave; se detiene con la preferencia activada | |
| M09 | Aspecto en tablet y en pantalla grande | Tablet y PC | Barra lateral en PC, sin barra inferior | |
