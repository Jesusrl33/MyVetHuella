// API REST de MyVetHuella.
// La identidad del usuario sale SIEMPRE de la sesión del servidor (req.session.usuario):
// nunca se confía en identificadores que envíe el navegador.
const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../config/db');

const router = express.Router();

/* ---------- Constantes y utilidades ---------- */
const FRANJAS = ['09:30', '10:30', '11:30', '12:30', '17:00', '18:00', '19:00'];
const TIPOS_VISITA = ['salud', 'conducta', 'nutricion', 'emergencia'];
const ESTADOS_VACUNA = ['al_dia', 'pendiente', 'sin_datos'];
// Estados a los que puede pasar el personal desde cada estado de una cita
const TRANSICIONES = { pendiente: ['confirmada', 'cancelada'], confirmada: ['completada', 'cancelada'] };
const HASH_RELLENO = '$2a$10$FdV6wNxI6Lm8vO2KufrC4.gv1fBqEjjMkF7yd7k4HvxPfDKHYLBwi'; // iguala el tiempo si el correo no existe

const hoy = () => new Date().toLocaleDateString('sv-SE'); // AAAA-MM-DD en hora local
const horaAhora = () => new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', hour12: false });
// Fecha real y con formato AAAA-MM-DD (rechaza 2026-02-31)
const fechaValida = (f) => /^\d{4}-\d{2}-\d{2}$/.test(f || '') && new Date(f + 'T12:00:00').toLocaleDateString('sv-SE') === f;
const entero = (v) => (/^\d+$/.test(String(v)) ? Number(v) : null);
const publico = (u) => ({ id: u.id, nombre: u.nombre, email: u.email, rol: u.rol, telefono: u.telefono,
  estado_laboral: u.estado_laboral, es_empleado_activo: Number(u.es_empleado_activo) });

/* ---------- Middleware de acceso ---------- */
const manejar = (fn) => (req, res, next) => fn(req, res, next).catch(next); // errores async -> manejador central
const requiereLogin = (req, res, next) => (req.session.usuario ? next() : res.status(401).json({ error: 'Inicia sesión para continuar' }));
const requiereRol = (...roles) => (req, res, next) => (roles.includes(req.session.usuario.rol) ? next() : res.status(403).json({ error: 'No tienes permiso para esta acción' }));
// Personal operativo: empleado, o jefe con "Actuar también como empleado" activado
const esPersonal = (u) => u.rol === 'empleado' || (u.rol === 'jefe' && Number(u.es_empleado_activo) === 1);
const requierePersonal = (req, res, next) => (esPersonal(req.session.usuario) ? next() : res.status(403).json({ error: 'Solo el personal de la clínica puede hacer esto' }));

/* ---------- Acceso: login, logout y sesión ---------- */
// Límite sencillo de intentos fallidos por correo (protege frente a fuerza bruta)
const intentos = new Map();
const LIMITE = 5, VENTANA = 15 * 60 * 1000;
const bloqueado = (k) => { const r = intentos.get(k); if (r && Date.now() > r.hasta) { intentos.delete(k); return false; } return Boolean(r) && r.n >= LIMITE; };
const registrarFallo = (k) => { const r = intentos.get(k) || { n: 0, hasta: Date.now() + VENTANA }; r.n += 1; intentos.set(k, r); };

router.get('/health', manejar(async (req, res) => {
  const [rows] = await pool.query('SELECT 1 AS ok');
  res.json({ status: 'ok', db: rows[0].ok === 1 ? 'connected' : 'error' });
}));

router.post('/login', manejar(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase(), password = String(req.body.password || '');
  if (!email || !password) return res.status(400).json({ error: 'Debes indicar correo y contraseña' });
  if (bloqueado(email)) return res.status(429).json({ error: 'Demasiados intentos fallidos. Espera unos minutos.' });

  const [rows] = await pool.query('SELECT id, nombre, email, password, rol, telefono, estado_laboral, es_empleado_activo FROM usuarios WHERE email = ?', [email]);
  const u = rows[0];
  let ok = false;
  if (!u) await bcrypt.compare(password, HASH_RELLENO);
  else if (u.password.startsWith('$2')) ok = await bcrypt.compare(password, u.password);
  else if (u.password === password) { // contraseña antigua en texto plano: se acepta una vez y se cifra
    ok = true;
    await pool.query('UPDATE usuarios SET password = ? WHERE id = ?', [await bcrypt.hash(password, 10), u.id]);
  }
  if (!ok) { registrarFallo(email); return res.status(401).json({ error: 'Credenciales incorrectas' }); }

  intentos.delete(email);
  await new Promise((resolve, reject) => req.session.regenerate((e) => (e ? reject(e) : resolve()))); // evita fijación de sesión
  req.session.usuario = publico(u);
  res.json({ message: 'Inicio de sesión correcto', usuario: req.session.usuario });
}));

router.post('/logout', (req, res) => {
  req.session.destroy(() => { res.clearCookie('mvh.sid'); res.json({ message: 'Sesión cerrada' }); });
});

// Devuelve el usuario de la sesión leído de la base de datos (el navegador lo usa al cargar el panel)
router.get('/sesion', requiereLogin, manejar(async (req, res) => {
  const [rows] = await pool.query('SELECT id, nombre, email, rol, telefono, estado_laboral, es_empleado_activo FROM usuarios WHERE id = ?', [req.session.usuario.id]);
  if (rows.length === 0) return req.session.destroy(() => res.status(401).json({ error: 'La sesión ya no es válida' }));
  req.session.usuario = publico(rows[0]);
  res.json({ usuario: req.session.usuario });
}));

/* ---------- Datos generales (cualquier usuario con sesión) ---------- */
router.get('/servicios', requiereLogin, manejar(async (req, res) => {
  const [rows] = await pool.query('SELECT id, nombre, descripcion, duracion_min, precio FROM servicios ORDER BY id');
  res.json(rows);
}));

router.get('/clinica', requiereLogin, manejar(async (req, res) => {
  const [rows] = await pool.query('SELECT nombre, direccion, telefono, telefono_urgencias, email, lat, lng FROM clinica LIMIT 1');
  if (rows.length === 0) return res.status(404).json({ error: 'Clínica no configurada' });
  const c = rows[0];
  res.json({ ...c, lat: c.lat === null ? null : Number(c.lat), lng: c.lng === null ? null : Number(c.lng) });
}));

// Franjas ocupadas de un día: solo horas, nunca datos de otros clientes
router.get('/disponibilidad', requiereLogin, manejar(async (req, res) => {
  const { fecha } = req.query;
  if (!fechaValida(fecha)) return res.status(400).json({ error: 'Indica una fecha válida (AAAA-MM-DD)' });
  const [rows] = await pool.query("SELECT TIME_FORMAT(hora, '%H:%i') AS hora FROM citas WHERE fecha = ? AND estado <> 'cancelada'", [fecha]);
  res.json({ fecha, franjas: FRANJAS, ocupadas: rows.map((r) => r.hora) });
}));

/* ---------- Citas ---------- */
router.get('/citas', requiereLogin, manejar(async (req, res) => {
  const u = req.session.usuario;
  let filtro = '', params = [];
  if (u.rol === 'cliente') {
    filtro = 'WHERE c.cliente_id = ?';
    params = [u.id];
  } else if (esPersonal(u) || u.rol === 'jefe') {
    filtro = '';
    params = [];
  } else {
    return res.status(403).json({ error: 'Este perfil no puede consultar citas con datos de clientes' });
  }

  const [rows] = await pool.query(`
    SELECT c.id, DATE_FORMAT(c.fecha, '%Y-%m-%d') AS fecha, TIME_FORMAT(c.hora, '%H:%i') AS hora, c.estado, c.notas, c.tipo_visita, c.resumen,
           m.nombre AS mascota, m.especie, s.nombre AS servicio, s.precio, u_cli.nombre AS cliente, u_emp.nombre AS empleado
    FROM citas c
    INNER JOIN mascotas m ON c.mascota_id = m.id
    INNER JOIN servicios s ON c.servicio_id = s.id
    INNER JOIN usuarios u_cli ON c.cliente_id = u_cli.id
    LEFT JOIN usuarios u_emp ON c.empleado_id = u_emp.id
    ${filtro}
    ORDER BY c.fecha ASC, c.hora ASC`, params);
  res.json(rows);
}));

router.post('/citas', requiereLogin, requiereRol('cliente'), manejar(async (req, res) => {
  const u = req.session.usuario;
  const { mascota_id, servicio_id, fecha, notas, tipo_visita } = req.body;
  const hora = String(req.body.hora || '').slice(0, 5);
  if (!mascota_id || !servicio_id || !fecha || !hora) return res.status(400).json({ error: 'Faltan datos obligatorios para la cita' });
  if (!fechaValida(fecha)) return res.status(400).json({ error: 'Fecha no válida' });
  if (fecha < hoy() || (fecha === hoy() && hora <= horaAhora())) return res.status(400).json({ error: 'Esa fecha u hora ya ha pasado' });
  if (!FRANJAS.includes(hora)) return res.status(400).json({ error: 'Franja horaria no válida' });

  const [propia] = await pool.query('SELECT id FROM mascotas WHERE id = ? AND cliente_id = ?', [mascota_id, u.id]);
  if (propia.length === 0) return res.status(403).json({ error: 'La mascota no pertenece a este cliente' });
  const [serv] = await pool.query('SELECT id FROM servicios WHERE id = ?', [servicio_id]);
  if (serv.length === 0) return res.status(400).json({ error: 'Servicio no válido' });

  try { // el índice único slot_activo garantiza que dos peticiones simultáneas no ocupen la misma franja
    const [r] = await pool.query(
      "INSERT INTO citas (cliente_id, mascota_id, servicio_id, fecha, hora, estado, notas, tipo_visita) VALUES (?, ?, ?, ?, ?, 'pendiente', ?, ?)",
      [u.id, mascota_id, servicio_id, fecha, hora, String(notas || '').trim().slice(0, 255) || null, TIPOS_VISITA.includes(tipo_visita) ? tipo_visita : 'salud']);
    res.status(201).json({ message: 'Cita creada correctamente', id: r.insertId });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Esa franja ya está ocupada, elige otra' });
    throw err;
  }
}));

// Comprueba que la cita existe y es del cliente de la sesión
async function citaDelCliente(req) {
  const id = entero(req.params.id);
  if (id === null) return { status: 400, error: 'Identificador de cita no válido' };
  const [rows] = await pool.query('SELECT id, cliente_id, estado FROM citas WHERE id = ?', [id]);
  if (rows.length === 0) return { status: 404, error: 'Cita no encontrada' };
  if (rows[0].cliente_id !== req.session.usuario.id) return { status: 403, error: 'Solo puedes gestionar tus propias citas' };
  return { cita: rows[0] };
}

router.patch('/citas/:id/cancelar', requiereLogin, requiereRol('cliente'), manejar(async (req, res) => {
  const r = await citaDelCliente(req);
  if (r.error) return res.status(r.status).json({ error: r.error });
  if (!['pendiente', 'confirmada'].includes(r.cita.estado)) return res.status(409).json({ error: 'Esta cita ya no se puede cancelar' });
  await pool.query("UPDATE citas SET estado = 'cancelada' WHERE id = ?", [r.cita.id]); // al cancelar, la franja queda libre
  res.json({ message: 'Cita cancelada' });
}));

router.delete('/citas/:id', requiereLogin, requiereRol('cliente'), manejar(async (req, res) => {
  const r = await citaDelCliente(req);
  if (r.error) return res.status(r.status).json({ error: r.error });
  if (r.cita.estado !== 'cancelada') return res.status(409).json({ error: 'Solo se pueden eliminar citas canceladas' });
  await pool.query('DELETE FROM citas WHERE id = ?', [r.cita.id]);
  res.json({ message: 'Cita eliminada' });
}));

// El personal o el jefe confirman, completan (con resumen de la visita) o cancelan citas
router.patch('/citas/:id/estado', requiereLogin, requiereRol('empleado', 'jefe'), manejar(async (req, res) => {
  const u = req.session.usuario, id = entero(req.params.id), { estado } = req.body, resumen = String(req.body.resumen || '').trim();
  if (id === null) return res.status(400).json({ error: 'Identificador de cita no válido' });
  const [rows] = await pool.query('SELECT id, estado, empleado_id FROM citas WHERE id = ?', [id]);
  if (rows.length === 0) return res.status(404).json({ error: 'Cita no encontrada' });
  const cita = rows[0];
  if (!(TRANSICIONES[cita.estado] || []).includes(estado)) return res.status(409).json({ error: `Una cita ${cita.estado} no puede pasar a ${estado}` });
  if (estado === 'completada' && !resumen) return res.status(400).json({ error: 'Escribe un resumen de la visita para completarla' });
  // al confirmar o completar, la cita queda asignada a quien la gestiona
  await pool.query('UPDATE citas SET estado = ?, resumen = COALESCE(?, resumen), empleado_id = COALESCE(empleado_id, ?) WHERE id = ?',
    [estado, resumen ? resumen.slice(0, 2000) : null, estado === 'cancelada' ? null : u.id, id]);
  res.json({ message: `Cita ${estado}` });
}));

/* ---------- Mascotas (alta, consulta, edición y baja) ---------- */
// Valida y normaliza los datos; el estado de vacunación solo lo toca el personal
function validarMascota(b, personal) {
  const nombre = String(b.nombre || '').trim(), especie = String(b.especie || '').trim(), raza = String(b.raza || '').trim() || null;
  const edad = b.edad === '' || b.edad == null ? null : Number(b.edad);
  if (!nombre || nombre.length > 60) return { error: 'El nombre es obligatorio (máximo 60 caracteres)' };
  if (!especie || especie.length > 30) return { error: 'La especie es obligatoria (máximo 30 caracteres)' };
  if (raza && raza.length > 60) return { error: 'La raza es demasiado larga' };
  if (edad !== null && (!Number.isInteger(edad) || edad < 0 || edad > 40)) return { error: 'La edad debe estar entre 0 y 40 años' };
  const v = { nombre, especie, raza, edad };
  if (personal && b.estado_vacunacion !== undefined) {
    if (!ESTADOS_VACUNA.includes(b.estado_vacunacion)) return { error: 'Estado de vacunación no válido' };
    if (b.ultima_vacuna && !fechaValida(b.ultima_vacuna)) return { error: 'Fecha de última vacuna no válida' };
    v.estado_vacunacion = b.estado_vacunacion; v.ultima_vacuna = b.ultima_vacuna || null;
  }
  return { v };
}
// Carga la mascota y comprueba que el usuario puede gestionarla (dueño o personal/jefe)
async function mascotaGestionable(req) {
  const u = req.session.usuario, id = entero(req.params.id);
  if (id === null) return { status: 400, error: 'Identificador de mascota no válido' };
  const [rows] = await pool.query('SELECT id, cliente_id FROM mascotas WHERE id = ?', [id]);
  if (rows.length === 0) return { status: 404, error: 'Mascota no encontrada' };
  const personal = esPersonal(u) || u.rol === 'jefe';
  if (!personal && !(u.rol === 'cliente' && rows[0].cliente_id === u.id)) return { status: 403, error: 'Solo puedes gestionar tus propias mascotas' };
  return { mascota: rows[0], personal };
}

router.get('/mascotas', requiereLogin, manejar(async (req, res) => {
  const u = req.session.usuario;
  let filtro = '', params = [];
  if (u.rol === 'cliente') { filtro = 'WHERE m.cliente_id = ?'; params = [u.id]; }
  else if (esPersonal(u) || u.rol === 'jefe') { const c = entero(req.query.clienteId); if (c !== null) { filtro = 'WHERE m.cliente_id = ?'; params = [c]; } }
  else return res.status(403).json({ error: 'Sin permiso para ver las mascotas' });
  const [rows] = await pool.query(`
    SELECT m.id, m.nombre, m.especie, m.raza, m.edad, m.estado_vacunacion, DATE_FORMAT(m.ultima_vacuna, '%Y-%m-%d') AS ultima_vacuna, m.cliente_id, u.nombre AS dueno
    FROM mascotas m INNER JOIN usuarios u ON m.cliente_id = u.id ${filtro} ORDER BY m.nombre ASC`, params);
  res.json(rows);
}));

// Lista de dueños (clientes) con su número de mascotas: empleado o jefe
router.get('/duenos', requiereLogin, requiereRol('empleado', 'jefe'), manejar(async (req, res) => {
  const [rows] = await pool.query(`
    SELECT u.id, u.nombre, COUNT(m.id) AS mascotas FROM usuarios u LEFT JOIN mascotas m ON m.cliente_id = u.id
    WHERE u.rol = 'cliente' GROUP BY u.id, u.nombre ORDER BY u.nombre ASC`);
  res.json(rows.map((r) => ({ ...r, mascotas: Number(r.mascotas) })));
}));

router.post('/mascotas', requiereLogin, manejar(async (req, res) => {
  const u = req.session.usuario, personal = esPersonal(u) || u.rol === 'jefe';
  if (!personal && u.rol !== 'cliente') return res.status(403).json({ error: 'No tienes permiso para registrar mascotas' });
  const { v, error } = validarMascota(req.body, personal);
  if (error) return res.status(400).json({ error });
  let clienteId = u.id; // el cliente solo puede registrar mascotas a su nombre
  if (personal) {
    clienteId = entero(req.body.cliente_id);
    const [c] = clienteId === null ? [[]] : await pool.query("SELECT id FROM usuarios WHERE id = ? AND rol = 'cliente'", [clienteId]);
    if (c.length === 0) return res.status(400).json({ error: 'Indica un cliente válido' });
  }
  const [r] = await pool.query('INSERT INTO mascotas (cliente_id, nombre, especie, raza, edad, estado_vacunacion, ultima_vacuna) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [clienteId, v.nombre, v.especie, v.raza, v.edad, v.estado_vacunacion || 'sin_datos', v.ultima_vacuna || null]);
  res.status(201).json({ message: 'Mascota registrada', id: r.insertId });
}));

router.put('/mascotas/:id', requiereLogin, manejar(async (req, res) => {
  const g = await mascotaGestionable(req);
  if (g.error) return res.status(g.status).json({ error: g.error });
  const { v, error } = validarMascota(req.body, g.personal);
  if (error) return res.status(400).json({ error });
  const campos = ['nombre = ?', 'especie = ?', 'raza = ?', 'edad = ?'], valores = [v.nombre, v.especie, v.raza, v.edad];
  if (v.estado_vacunacion !== undefined) { campos.push('estado_vacunacion = ?', 'ultima_vacuna = ?'); valores.push(v.estado_vacunacion, v.ultima_vacuna); }
  await pool.query(`UPDATE mascotas SET ${campos.join(', ')} WHERE id = ?`, [...valores, g.mascota.id]);
  res.json({ message: 'Mascota actualizada' });
}));

router.delete('/mascotas/:id', requiereLogin, manejar(async (req, res) => {
  const g = await mascotaGestionable(req);
  if (g.error) return res.status(g.status).json({ error: g.error });
  const [activas] = await pool.query("SELECT COUNT(*) AS n FROM citas WHERE mascota_id = ? AND estado IN ('pendiente','confirmada')", [g.mascota.id]);
  if (Number(activas[0].n) > 0) return res.status(409).json({ error: 'Tiene citas activas: cancélalas antes de eliminarla' });
  await pool.query('DELETE FROM mascotas WHERE id = ?', [g.mascota.id]); // borra también su historial de citas (ON DELETE CASCADE)
  res.json({ message: 'Mascota eliminada' });
}));

/* ---------- Jefe: resumen directivo (sin datos personales de clientes) ---------- */
router.use('/jefe', requiereLogin, requiereRol('jefe'));

router.get('/jefe/resumen', manejar(async (req, res) => {
  const [[emp]] = await pool.query(`SELECT COUNT(*) AS total, SUM(estado_laboral = 'trabajando') AS trabajando, SUM(estado_laboral = 'descanso') AS descanso FROM usuarios WHERE rol = 'empleado'`);
  const [plantilla] = await pool.query("SELECT id, nombre, estado_laboral FROM usuarios WHERE rol = 'empleado' ORDER BY nombre ASC");
  const [[cit]] = await pool.query(`SELECT COUNT(*) AS total, SUM(estado = 'pendiente') AS pendientes, SUM(estado = 'confirmada') AS confirmadas, SUM(estado = 'completada') AS completadas FROM citas`);
  const [[mas]] = await pool.query('SELECT COUNT(*) AS total FROM mascotas');
  res.json({
    empleados: { total: Number(emp.total || 0), trabajando: Number(emp.trabajando || 0), descanso: Number(emp.descanso || 0), lista: plantilla },
    citas: { total: Number(cit.total || 0), pendientes: Number(cit.pendientes || 0), confirmadas: Number(cit.confirmadas || 0), completadas: Number(cit.completadas || 0) },
    mascotasRegistradas: Number(mas.total || 0)
  });
}));

router.patch('/jefe/empleados/:id/estado', manejar(async (req, res) => {
  const id = entero(req.params.id), { estado_laboral } = req.body;
  if (id === null || !['trabajando', 'descanso'].includes(estado_laboral)) return res.status(400).json({ error: 'Estado laboral no válido' });
  const [r] = await pool.query("UPDATE usuarios SET estado_laboral = ? WHERE id = ? AND rol = 'empleado'", [estado_laboral, id]);
  if (r.affectedRows === 0) return res.status(404).json({ error: 'Empleado no encontrado' });
  res.json({ message: 'Estado laboral actualizado' });
}));

// El jefe activa o desactiva "Actuar también como empleado" (solo sobre su propia cuenta)
router.patch('/jefe/modo-empleado', manejar(async (req, res) => {
  const activo = req.body.activo ? 1 : 0;
  await pool.query('UPDATE usuarios SET es_empleado_activo = ? WHERE id = ?', [activo, req.session.usuario.id]);
  req.session.usuario.es_empleado_activo = activo;
  res.json({ es_empleado_activo: activo });
}));

// Calendario de descansos de 7 días a partir de "inicio"
router.get('/jefe/calendario', manejar(async (req, res) => {
  const { inicio } = req.query;
  if (!fechaValida(inicio)) return res.status(400).json({ error: 'Fecha de inicio no válida' });
  const [empleados] = await pool.query("SELECT id, nombre FROM usuarios WHERE rol = 'empleado' ORDER BY nombre ASC");
  const [descansos] = await pool.query("SELECT empleado_id, DATE_FORMAT(fecha, '%Y-%m-%d') AS fecha FROM descansos WHERE fecha >= ? AND fecha < DATE_ADD(?, INTERVAL 7 DAY)", [inicio, inicio]);
  res.json({ empleados, descansos });
}));

router.post('/jefe/descansos', manejar(async (req, res) => {
  const empleadoId = entero(req.body.empleado_id), { fecha, descansa } = req.body;
  if (empleadoId === null || !fechaValida(fecha)) return res.status(400).json({ error: 'Datos de descanso no válidos' });
  if (descansa) await pool.query("INSERT IGNORE INTO descansos (empleado_id, fecha) SELECT id, ? FROM usuarios WHERE id = ? AND rol = 'empleado'", [fecha, empleadoId]);
  else await pool.query('DELETE FROM descansos WHERE empleado_id = ? AND fecha = ?', [empleadoId, fecha]);
  res.json({ message: 'Calendario actualizado' });
}));

module.exports = router;