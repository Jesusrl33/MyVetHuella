-- ============================================================
-- MyVetHuella · Datos de ejemplo (ejecutar después de schema.sql)
-- Contraseña de TODOS los usuarios de prueba: 1234 (guardada cifrada con bcrypt)
-- Las fechas son relativas a hoy, así que la demo siempre tiene citas próximas.
-- Se puede ejecutar varias veces: INSERT IGNORE no duplica filas.
-- ============================================================
USE myvethuella;
SET NAMES utf8mb4; -- importación segura de acentos y eñes con cualquier cliente

INSERT IGNORE INTO usuarios (id, nombre, email, password, rol, telefono, estado_laboral) VALUES
 (1, 'Laura Gómez',      'jefe@myvethuella.com',    '$2a$10$FdV6wNxI6Lm8vO2KufrC4.gv1fBqEjjMkF7yd7k4HvxPfDKHYLBwi', 'jefe',     '600000001', 'trabajando'),
 (2, 'Dra. Marta Ruiz',  'vet@myvethuella.com',     '$2a$10$FdV6wNxI6Lm8vO2KufrC4.gv1fBqEjjMkF7yd7k4HvxPfDKHYLBwi', 'empleado', '600000002', 'trabajando'),
 (3, 'Dr. Pablo Gil',    'pablo@myvethuella.com',   '$2a$10$FdV6wNxI6Lm8vO2KufrC4.gv1fBqEjjMkF7yd7k4HvxPfDKHYLBwi', 'empleado', '600000003', 'descanso'),
 (4, 'Pepito Pérez',     'cliente@myvethuella.com', '$2a$10$FdV6wNxI6Lm8vO2KufrC4.gv1fBqEjjMkF7yd7k4HvxPfDKHYLBwi', 'cliente',  '600111222', 'trabajando'),
 (5, 'Ana López',        'ana@myvethuella.com',     '$2a$10$FdV6wNxI6Lm8vO2KufrC4.gv1fBqEjjMkF7yd7k4HvxPfDKHYLBwi', 'cliente',  '600333444', 'trabajando'),
 (6, 'Carlos Ruiz',      'carlos@myvethuella.com',  '$2a$10$FdV6wNxI6Lm8vO2KufrC4.gv1fBqEjjMkF7yd7k4HvxPfDKHYLBwi', 'cliente',  '600555666', 'trabajando'),
 (7, 'Lucía Navarro',    'lucia@myvethuella.com',   '$2a$10$FdV6wNxI6Lm8vO2KufrC4.gv1fBqEjjMkF7yd7k4HvxPfDKHYLBwi', 'cliente',  '600777888', 'trabajando'),
 (8, 'Javier Romero',    'javier@myvethuella.com',  '$2a$10$FdV6wNxI6Lm8vO2KufrC4.gv1fBqEjjMkF7yd7k4HvxPfDKHYLBwi', 'cliente',  '600999000', 'trabajando');

INSERT IGNORE INTO mascotas (id, cliente_id, nombre, especie, raza, edad, estado_vacunacion, ultima_vacuna) VALUES
 (1, 4, 'Luna', 'Perro',  'Labrador',        4, 'al_dia',    DATE_SUB(CURDATE(), INTERVAL 3 MONTH)),
 (2, 4, 'Miso', 'Gato',   'Europeo',         2, 'pendiente', DATE_SUB(CURDATE(), INTERVAL 14 MONTH)),
 (3, 5, 'Rocky','Perro',  'Bulldog francés', 6, 'al_dia',    DATE_SUB(CURDATE(), INTERVAL 5 MONTH)),
 (4, 6, 'Kira', 'Gato',   'Siamés',          1, 'sin_datos', NULL),
 (5, 5, 'Nube', 'Roedor', 'Conejo enano',    3, 'pendiente', DATE_SUB(CURDATE(), INTERVAL 13 MONTH)),
 (6, 7, 'Toby', 'Perro',  'Golden retriever',5, 'al_dia',    DATE_SUB(CURDATE(), INTERVAL 2 MONTH)),
 (7, 8, 'Coco', 'Gato',   'Común',           3, 'al_dia',    DATE_SUB(CURDATE(), INTERVAL 4 MONTH));

INSERT IGNORE INTO servicios (id, nombre, descripcion, duracion_min, precio) VALUES
 (1, 'Consulta general',      'Revisión general y exploración',          30, 30.00),
 (2, 'Vacunación',            'Vacunas y desparasitación',               15, 25.00),
 (3, 'Peluquería',            'Baño, corte y cuidado del pelo',          60, 40.00),
 (4, 'Urgencia',              'Atención prioritaria',                    30, 60.00),
 (5, 'Revisión dental',       'Limpieza y control dental',               30, 45.00),
 (6, 'Consulta de nutrición', 'Plan de alimentación y control de peso',  30, 35.00);

INSERT IGNORE INTO citas (id, cliente_id, mascota_id, servicio_id, empleado_id, fecha, hora, estado, tipo_visita, notas, resumen) VALUES
 (1, 4, 1, 4, 2, DATE_SUB(CURDATE(), INTERVAL 1 DAY),  '10:30', 'completada', 'emergencia', 'Ingesta de un objeto',
    'Atención urgente por ingesta de un objeto. Exploración y observación de 2 horas. Sin complicaciones; dieta blanda 48 h.'),
 (2, 4, 2, 1, 2, DATE_SUB(CURDATE(), INTERVAL 20 DAY), '11:30', 'completada', 'salud', 'Revisión anual',
    'Revisión general. Peso estable, buen estado de piel y dientes. Se recomienda actualizar la vacuna.'),
 (3, 5, 3, 6, 2, DATE_SUB(CURDATE(), INTERVAL 45 DAY), '17:00', 'completada', 'nutricion', 'Sobrepeso leve',
    'Consulta de nutrición. Se ajusta la ración diaria y se recomienda pienso de control de peso con pesaje mensual.'),
 (4, 6, 4, 1, 2, DATE_SUB(CURDATE(), INTERVAL 70 DAY), '18:00', 'completada', 'conducta', 'Ansiedad por separación',
    'Seguimiento de conducta. Ejercicios de habituación y paseos más largos. Revisión en 4 semanas.'),
 (5, 4, 1, 2, NULL, DATE_ADD(CURDATE(), INTERVAL 3 DAY), '09:30', 'pendiente',  'salud',     'Vacuna anual', NULL),
 (6, 5, 3, 5, 2,    DATE_ADD(CURDATE(), INTERVAL 5 DAY), '10:30', 'confirmada', 'salud',     NULL, NULL),
 (7, 6, 4, 1, NULL, DATE_ADD(CURDATE(), INTERVAL 7 DAY), '17:00', 'pendiente',  'conducta',  'Seguimiento', NULL),
 (8, 4, 2, 3, NULL, DATE_ADD(CURDATE(), INTERVAL 2 DAY), '12:30', 'cancelada',  'salud',     'Cancelada por el cliente', NULL),
 (9, 7, 6, 2, 2,    DATE_ADD(CURDATE(), INTERVAL 4 DAY), '11:30', 'confirmada', 'salud',     'Refuerzo vacuna anual', NULL),
 (10,8, 7, 1, NULL, DATE_ADD(CURDATE(), INTERVAL 6 DAY), '12:30', 'pendiente',  'salud',     'Revisión general y peso', NULL);

INSERT IGNORE INTO descansos (empleado_id, fecha) VALUES
 (3, DATE_ADD(CURDATE(), INTERVAL 1 DAY)), (3, DATE_ADD(CURDATE(), INTERVAL 2 DAY)), (2, DATE_ADD(CURDATE(), INTERVAL 4 DAY));

INSERT IGNORE INTO clinica (id, nombre, direccion, telefono, telefono_urgencias, email, lat, lng) VALUES
 (1, 'ClinicaSevilla', 'Calle Ejemplo 12, 41001 Sevilla', '123456789', '123456789', 'contacto@clinicasevilla-ejemplo.es', 37.389100, -5.984500);