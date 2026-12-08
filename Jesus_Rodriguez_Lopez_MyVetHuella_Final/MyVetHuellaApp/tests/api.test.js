// Pruebas automáticas de la API contra una base de datos real (MariaDB con schema.sql + seed.sql cargados).
// Ejecutar: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../server');
const pool = require('../config/db');

let servidor, base;
test.before(async () => {
  await new Promise((ok) => { servidor = app.listen(0, '127.0.0.1', ok); });
  base = `http://127.0.0.1:${servidor.address().port}`;
});
test.after(async () => { // limpia lo creado por las pruebas
  await pool.query("DELETE FROM citas WHERE notas LIKE 'TEST%'");
  await pool.query("DELETE FROM mascotas WHERE nombre LIKE 'TEST%'");
  await pool.query("DELETE FROM usuarios WHERE email LIKE '%@test.local'");
  await pool.query('DELETE FROM descansos WHERE fecha >= DATE_ADD(CURDATE(), INTERVAL 300 DAY)');
  servidor.close(); await pool.end();
});

async function llamar(metodo, ruta, { body, cookie } = {}) {
  const res = await fetch(base + ruta, { method: metodo, body: body ? JSON.stringify(body) : undefined,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) } });
  const sc = res.headers.get('set-cookie');
  return { status: res.status, data: await res.json().catch(() => ({})), cookie: sc ? sc.split(';')[0] : null };
}
async function entrar(email, password = '1234') {
  const r = await llamar('POST', '/api/login', { body: { email, password } });
  assert.equal(r.status, 200, `login de ${email}`);
  return r.cookie;
}
const fecha = (dias) => { const d = new Date(); d.setDate(d.getDate() + dias); return d.toLocaleDateString('sv-SE'); };
const dia = 40 + Math.floor(Math.random() * 200); // día lejano al azar: evita choques con los datos de ejemplo
const CLIENTE = 'cliente@myvethuella.com', VET = 'vet@myvethuella.com', PABLO = 'pablo@myvethuella.com', JEFE = 'jefe@myvethuella.com', ANA = 'ana@myvethuella.com';

/* ---------- Acceso y seguridad ---------- */
test('T01 login correcto devuelve usuario y cookie de sesión (sin contraseña)', async () => {
  const r = await llamar('POST', '/api/login', { body: { email: CLIENTE, password: '1234' } });
  assert.equal(r.status, 200); assert.ok(r.cookie); assert.equal(r.data.usuario.rol, 'cliente'); assert.equal(r.data.usuario.password, undefined);
});
test('T02 login con contraseña incorrecta devuelve 401', async () => {
  assert.equal((await llamar('POST', '/api/login', { body: { email: CLIENTE, password: 'mal' } })).status, 401);
});
test('T03 tras 5 fallos seguidos se bloquea el correo (429)', async () => {
  for (let i = 0; i < 5; i++) await llamar('POST', '/api/login', { body: { email: 'limite@test.local', password: 'x' } });
  assert.equal((await llamar('POST', '/api/login', { body: { email: 'limite@test.local', password: 'x' } })).status, 429);
});
test('T04 las contraseñas están cifradas y una en texto plano se migra al entrar', async () => {
  const [seed] = await pool.query('SELECT password FROM usuarios WHERE email = ?', [CLIENTE]);
  assert.ok(seed[0].password.startsWith('$2'));
  await pool.query("INSERT INTO usuarios (nombre, email, password, rol) VALUES ('Plano', 'plano@test.local', 'abc123', 'cliente')");
  await entrar('plano@test.local', 'abc123');
  const [r] = await pool.query("SELECT password FROM usuarios WHERE email = 'plano@test.local'");
  assert.ok(r[0].password.startsWith('$2'));
});
test('T05 sin sesión la API privada devuelve 401', async () => {
  for (const ruta of ['/api/citas', '/api/mascotas', '/api/servicios', '/api/jefe/resumen']) assert.equal((await llamar('GET', ruta)).status, 401, ruta);
});
test('T06 cerrar sesión invalida la cookie', async () => {
  const cookie = await entrar(CLIENTE);
  assert.equal((await llamar('GET', '/api/sesion', { cookie })).status, 200);
  await llamar('POST', '/api/logout', { cookie });
  assert.equal((await llamar('GET', '/api/sesion', { cookie })).status, 401);
});

/* ---------- Separación de roles y privacidad ---------- */
test('T07 el cliente no accede a rutas de jefe ni del personal', async () => {
  const cookie = await entrar(CLIENTE);
  for (const ruta of ['/api/jefe/resumen', '/api/duenos', `/api/jefe/calendario?inicio=${fecha(0)}`]) assert.equal((await llamar('GET', ruta, { cookie })).status, 403, ruta);
});
test('T08 el cliente solo ve sus mascotas, aunque pida las de otro', async () => {
  const cookie = await entrar(CLIENTE);
  const r = await llamar('GET', '/api/mascotas?clienteId=5', { cookie });
  assert.equal(r.status, 200); assert.ok(r.data.length > 0); assert.ok(r.data.every((m) => m.dueno === 'Pepito Pérez'));
});
test('T09 la disponibilidad solo devuelve horas, sin datos de otros clientes', async () => {
  const cookie = await entrar(CLIENTE);
  const r = await llamar('GET', `/api/disponibilidad?fecha=${fecha(3)}`, { cookie });
  assert.deepEqual(Object.keys(r.data).sort(), ['fecha', 'franjas', 'ocupadas']);
  assert.ok(r.data.ocupadas.includes('09:30'));
  assert.ok(!JSON.stringify(r.data).includes('Pepito'));
});
test('T10 el jefe puede consultar citas y clientes para demostraciones', async () => {
  const cookie = await entrar(JEFE);
  assert.equal((await llamar('GET', '/api/citas', { cookie })).status, 200);
  assert.equal((await llamar('GET', '/api/duenos', { cookie })).status, 200);
  assert.equal((await llamar('PATCH', '/api/jefe/modo-empleado', { cookie, body: { activo: true } })).status, 200);
  assert.equal((await llamar('GET', '/api/citas', { cookie })).status, 200);
  await llamar('PATCH', '/api/jefe/modo-empleado', { cookie, body: { activo: false } });
  assert.equal((await llamar('GET', '/api/citas', { cookie })).status, 200);
});
test('T11 el jefe ve el resumen directivo y el cliente no puede cambiar turnos', async () => {
  const jefe = await entrar(JEFE), cli = await entrar(CLIENTE);
  const r = await llamar('GET', '/api/jefe/resumen', { cookie: jefe });
  assert.equal(r.status, 200); assert.equal(r.data.empleados.total, 2);
  assert.equal((await llamar('PATCH', '/api/jefe/empleados/2/estado', { cookie: cli, body: { estado_laboral: 'descanso' } })).status, 403);
});

/* ---------- Citas ---------- */
let citaId;
test('T12 el cliente crea una cita y se valida fecha, hora y mascota', async () => {
  const cookie = await entrar(CLIENTE), f = fecha(dia);
  const cuerpo = { mascota_id: 1, servicio_id: 1, fecha: f, hora: '09:30', notas: 'TEST ciclo', tipo_visita: 'salud' };
  const r = await llamar('POST', '/api/citas', { cookie, body: cuerpo });
  assert.equal(r.status, 201); citaId = r.data.id;
  assert.equal((await llamar('POST', '/api/citas', { cookie, body: { ...cuerpo, fecha: fecha(-1), hora: '10:30' } })).status, 400, 'fecha pasada');
  assert.equal((await llamar('POST', '/api/citas', { cookie, body: { ...cuerpo, fecha: '2026-02-31' } })).status, 400, 'fecha inexistente');
  assert.equal((await llamar('POST', '/api/citas', { cookie, body: { ...cuerpo, hora: '03:00' } })).status, 400, 'franja no válida');
  assert.equal((await llamar('POST', '/api/citas', { cookie, body: { ...cuerpo, mascota_id: 3, hora: '10:30' } })).status, 403, 'mascota ajena');
});
test('T13 una franja ocupada devuelve 409', async () => {
  const cookie = await entrar(CLIENTE);
  const r = await llamar('POST', '/api/citas', { cookie, body: { mascota_id: 2, servicio_id: 1, fecha: fecha(dia), hora: '09:30', notas: 'TEST dup' } });
  assert.equal(r.status, 409);
});
test('T14 dos reservas simultáneas de la misma franja: solo una se acepta', async () => {
  const cookie = await entrar(CLIENTE), f = fecha(dia + 1);
  const mandar = () => llamar('POST', '/api/citas', { cookie, body: { mascota_id: 1, servicio_id: 1, fecha: f, hora: '11:30', notas: 'TEST carrera' } });
  const estados = (await Promise.all([mandar(), mandar(), mandar()])).map((r) => r.status).sort();
  assert.deepEqual(estados, [201, 409, 409]);
});
test('T15 ciclo completo: confirmar, completar con resumen y verlo el cliente', async () => {
  const vet = await entrar(VET), cli = await entrar(CLIENTE);
  assert.equal((await llamar('PATCH', `/api/citas/${citaId}/estado`, { cookie: cli, body: { estado: 'confirmada' } })).status, 403, 'el cliente no cambia estados');
  assert.equal((await llamar('PATCH', `/api/citas/${citaId}/estado`, { cookie: vet, body: { estado: 'completada', resumen: 'x' } })).status, 409, 'pendiente no pasa a completada');
  assert.equal((await llamar('PATCH', `/api/citas/${citaId}/estado`, { cookie: vet, body: { estado: 'confirmada' } })).status, 200);
  assert.equal((await llamar('PATCH', `/api/citas/${citaId}/estado`, { cookie: vet, body: { estado: 'completada', resumen: '  ' } })).status, 400, 'sin resumen');
  assert.equal((await llamar('PATCH', `/api/citas/${citaId}/estado`, { cookie: vet, body: { estado: 'completada', resumen: 'Todo correcto. Próxima revisión en un año.' } })).status, 200);
  const mia = (await llamar('GET', '/api/citas', { cookie: cli })).data.find((c) => c.id === citaId);
  assert.equal(mia.estado, 'completada'); assert.match(mia.resumen, /Próxima revisión/);
  assert.equal((await llamar('PATCH', `/api/citas/${citaId}/cancelar`, { cookie: cli })).status, 409, 'una cita completada no se cancela');
});
test('T16 otro empleado no puede tocar una cita asignada', async () => {
  const cli = await entrar(CLIENTE), vet = await entrar(VET), pablo = await entrar(PABLO);
  const id = (await llamar('POST', '/api/citas', { cookie: cli, body: { mascota_id: 1, servicio_id: 1, fecha: fecha(dia + 2), hora: '12:30', notas: 'TEST asignada' } })).data.id;
  await llamar('PATCH', `/api/citas/${id}/estado`, { cookie: vet, body: { estado: 'confirmada' } });
  assert.equal((await llamar('PATCH', `/api/citas/${id}/estado`, { cookie: pablo, body: { estado: 'cancelada' } })).status, 403);
});
test('T17 el cliente cancela la suya (libera la franja) y no la de otros', async () => {
  const cli = await entrar(CLIENTE), ana = await entrar(ANA), f = fecha(dia + 3);
  const id = (await llamar('POST', '/api/citas', { cookie: cli, body: { mascota_id: 1, servicio_id: 1, fecha: f, hora: '17:00', notas: 'TEST cancelar' } })).data.id;
  assert.equal((await llamar('PATCH', `/api/citas/${id}/cancelar`, { cookie: ana })).status, 403, 'cita ajena');
  assert.equal((await llamar('PATCH', `/api/citas/${id}/cancelar`, { cookie: cli })).status, 200);
  assert.ok(!(await llamar('GET', `/api/disponibilidad?fecha=${f}`, { cookie: cli })).data.ocupadas.includes('17:00'), 'la franja queda libre');
  assert.equal((await llamar('POST', '/api/citas', { cookie: ana, body: { mascota_id: 3, servicio_id: 1, fecha: f, hora: '17:00', notas: 'TEST reutiliza' } })).status, 201);
});
test('T18 solo se eliminan citas canceladas y propias', async () => {
  const cli = await entrar(CLIENTE), ana = await entrar(ANA);
  const [[c]] = await pool.query("SELECT id FROM citas WHERE notas = 'TEST cancelar'");
  assert.equal((await llamar('DELETE', `/api/citas/${c.id}`, { cookie: ana })).status, 403);
  assert.equal((await llamar('DELETE', `/api/citas/${c.id}`, { cookie: cli })).status, 200);
  const [[v]] = await pool.query("SELECT id FROM citas WHERE notas = 'TEST reutiliza'");
  assert.equal((await llamar('DELETE', `/api/citas/${v.id}`, { cookie: ana })).status, 409, 'activa: no se elimina');
});

/* ---------- Mascotas (CRUD) ---------- */
let mascotaId;
test('T19 el cliente registra una mascota; los datos se validan', async () => {
  const cookie = await entrar(CLIENTE);
  assert.equal((await llamar('POST', '/api/mascotas', { cookie, body: { nombre: '', especie: 'Perro' } })).status, 400);
  assert.equal((await llamar('POST', '/api/mascotas', { cookie, body: { nombre: 'TEST Bolt', especie: 'Perro', edad: 99 } })).status, 400);
  const r = await llamar('POST', '/api/mascotas', { cookie, body: { nombre: 'TEST Bolt', especie: 'Perro', raza: 'Mestizo', edad: 3, cliente_id: 5 } });
  assert.equal(r.status, 201); mascotaId = r.data.id;
  const [[m]] = await pool.query('SELECT cliente_id FROM mascotas WHERE id = ?', [mascotaId]);
  assert.equal(m.cliente_id, 4, 'se registra a nombre del cliente de la sesión, no del que indique el navegador');
});
test('T20 edición: el dueño edita, otro cliente no, y la vacunación solo la cambia el personal', async () => {
  const cli = await entrar(CLIENTE), ana = await entrar(ANA), vet = await entrar(VET);
  assert.equal((await llamar('PUT', `/api/mascotas/${mascotaId}`, { cookie: ana, body: { nombre: 'TEST X', especie: 'Gato' } })).status, 403);
  assert.equal((await llamar('PUT', `/api/mascotas/${mascotaId}`, { cookie: cli, body: { nombre: 'TEST Bolt II', especie: 'Perro', edad: 4, estado_vacunacion: 'al_dia' } })).status, 200);
  const sin = (await llamar('GET', '/api/mascotas', { cookie: cli })).data.find((m) => m.id === mascotaId);
  assert.equal(sin.nombre, 'TEST Bolt II'); assert.equal(sin.estado_vacunacion, 'sin_datos', 'el cliente no puede marcarse vacunas');
  assert.equal((await llamar('PUT', `/api/mascotas/${mascotaId}`, { cookie: vet, body: { nombre: 'TEST Bolt II', especie: 'Perro', estado_vacunacion: 'al_dia', ultima_vacuna: fecha(-10) } })).status, 200);
  const con = (await llamar('GET', `/api/mascotas?clienteId=4`, { cookie: vet })).data.find((m) => m.id === mascotaId);
  assert.equal(con.estado_vacunacion, 'al_dia');
});
test('T21 el personal registra una mascota para un cliente', async () => {
  const vet = await entrar(VET);
  assert.equal((await llamar('POST', '/api/mascotas', { cookie: vet, body: { nombre: 'TEST Sin dueño', especie: 'Gato' } })).status, 400);
  assert.equal((await llamar('POST', '/api/mascotas', { cookie: vet, body: { nombre: 'TEST Para Ana', especie: 'Gato', cliente_id: 5 } })).status, 201);
});
test('T22 no se elimina una mascota con citas activas; sin ellas, sí', async () => {
  const cli = await entrar(CLIENTE), ana = await entrar(ANA);
  const id = (await llamar('POST', '/api/citas', { cookie: cli, body: { mascota_id: mascotaId, servicio_id: 1, fecha: fecha(dia + 4), hora: '18:00', notas: 'TEST baja' } })).data.id;
  assert.equal((await llamar('DELETE', `/api/mascotas/${mascotaId}`, { cookie: ana })).status, 403);
  assert.equal((await llamar('DELETE', `/api/mascotas/${mascotaId}`, { cookie: cli })).status, 409);
  await llamar('PATCH', `/api/citas/${id}/cancelar`, { cookie: cli });
  assert.equal((await llamar('DELETE', `/api/mascotas/${mascotaId}`, { cookie: cli })).status, 200);
});

/* ---------- Calendario del jefe ---------- */
test('T23 el jefe marca y quita un descanso', async () => {
  const jefe = await entrar(JEFE), f = fecha(300 + Math.floor(Math.random() * 20));
  assert.equal((await llamar('POST', '/api/jefe/descansos', { cookie: jefe, body: { empleado_id: 2, fecha: f, descansa: true } })).status, 200);
  let cal = (await llamar('GET', `/api/jefe/calendario?inicio=${f}`, { cookie: jefe })).data;
  assert.ok(cal.descansos.some((d) => d.empleado_id === 2 && d.fecha === f));
  await llamar('POST', '/api/jefe/descansos', { cookie: jefe, body: { empleado_id: 2, fecha: f, descansa: false } });
  cal = (await llamar('GET', `/api/jefe/calendario?inicio=${f}`, { cookie: jefe })).data;
  assert.ok(!cal.descansos.some((d) => d.fecha === f));
});
