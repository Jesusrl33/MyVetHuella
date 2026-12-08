-- 
-- MyVetHuella · Esquema completo de la base de datos
-- Requiere MariaDB 10.3 o superior (XAMPP actual lo cumple).
-- Ejecutar completo en phpMyAdmin (pestaña SQL) o con: mariadb -u root < sql/schema.sql
-- No borra nada: usa CREATE ... IF NOT EXISTS. Para empezar de cero: DROP DATABASE myvethuella;
-- 
SET NAMES utf8mb4;
CREATE DATABASE IF NOT EXISTS myvethuella CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE myvethuella;
SET NAMES utf8mb4; -- importación segura de acentos y eñes con cualquier cliente

-- Usuarios de los tres roles. La contraseña se guarda cifrada con bcrypt (nunca en texto plano).
CREATE TABLE IF NOT EXISTS usuarios (
  id                 INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nombre             VARCHAR(100) NOT NULL,
  email              VARCHAR(120) NOT NULL,
  password           VARCHAR(255) NOT NULL,
  rol                ENUM('cliente','empleado','jefe') NOT NULL,
  telefono           VARCHAR(20) NULL,
  estado_laboral     ENUM('trabajando','descanso') NOT NULL DEFAULT 'trabajando',  -- solo empleados
  es_empleado_activo TINYINT(1) NOT NULL DEFAULT 0,                                -- solo jefe: "Actuar también como empleado"
  creado_en          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_usuarios_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Mascotas: cada una pertenece a un cliente. Si se borra el cliente, se borran sus mascotas.
CREATE TABLE IF NOT EXISTS mascotas (
  id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  cliente_id        INT UNSIGNED NOT NULL,
  nombre            VARCHAR(60) NOT NULL,
  especie           VARCHAR(30) NOT NULL,
  raza              VARCHAR(60) NULL,
  edad              TINYINT UNSIGNED NULL,
  estado_vacunacion ENUM('al_dia','pendiente','sin_datos') NOT NULL DEFAULT 'sin_datos',
  ultima_vacuna     DATE NULL,
  creado_en         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_mascotas_cliente (cliente_id),
  CONSTRAINT fk_mascotas_cliente FOREIGN KEY (cliente_id) REFERENCES usuarios (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS servicios (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nombre       VARCHAR(80) NOT NULL,
  descripcion  VARCHAR(255) NULL,
  duracion_min SMALLINT UNSIGNED NOT NULL DEFAULT 30,
  precio       DECIMAL(8,2) NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Citas. Ciclo de estados: pendiente -> confirmada -> completada (o cancelada).
-- slot_activo evita dos citas activas en la misma fecha y hora, incluso con peticiones simultáneas:
-- vale NULL cuando la cita está cancelada así la franja queda libre y NULL no cuenta como duplicado.
CREATE TABLE IF NOT EXISTS citas (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  cliente_id  INT UNSIGNED NOT NULL,
  mascota_id  INT UNSIGNED NOT NULL,
  servicio_id INT UNSIGNED NOT NULL,
  empleado_id INT UNSIGNED NULL,
  fecha       DATE NOT NULL,
  hora        TIME NOT NULL,
  estado      ENUM('pendiente','confirmada','completada','cancelada') NOT NULL DEFAULT 'pendiente',
  tipo_visita ENUM('salud','conducta','nutricion','emergencia') NOT NULL DEFAULT 'salud',
  notas       VARCHAR(255) NULL,
  resumen     TEXT NULL,
  creado_en   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  slot_activo VARCHAR(20) GENERATED ALWAYS AS (IF(estado = 'cancelada', NULL, CONCAT(fecha, ' ', hora))) PERSISTENT,
  PRIMARY KEY (id),
  UNIQUE KEY uq_citas_slot_activo (slot_activo),
  KEY idx_citas_cliente (cliente_id),
  KEY idx_citas_fecha (fecha),
  CONSTRAINT fk_citas_cliente  FOREIGN KEY (cliente_id)  REFERENCES usuarios (id)  ON DELETE CASCADE,
  CONSTRAINT fk_citas_mascota  FOREIGN KEY (mascota_id)  REFERENCES mascotas (id)  ON DELETE CASCADE,
  CONSTRAINT fk_citas_servicio FOREIGN KEY (servicio_id) REFERENCES servicios (id) ON DELETE RESTRICT,
  CONSTRAINT fk_citas_empleado FOREIGN KEY (empleado_id) REFERENCES usuarios (id)  ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Calendario de descansos: una fila = ese empleado descansa ese día.
CREATE TABLE IF NOT EXISTS descansos (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  empleado_id INT UNSIGNED NOT NULL,
  fecha       DATE NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_descanso (empleado_id, fecha),
  CONSTRAINT fk_descansos_empleado FOREIGN KEY (empleado_id) REFERENCES usuarios (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Datos de la clínica (una sola fila). Aquí se cambia el teléfono de urgencias definitivo.
CREATE TABLE IF NOT EXISTS clinica (
  id                 TINYINT NOT NULL DEFAULT 1,
  nombre             VARCHAR(80) NOT NULL,
  direccion          VARCHAR(160) NULL,
  telefono           VARCHAR(20) NULL,
  telefono_urgencias VARCHAR(20) NULL,
  email              VARCHAR(120) NULL,
  lat                DECIMAL(9,6) NULL,
  lng                DECIMAL(9,6) NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
