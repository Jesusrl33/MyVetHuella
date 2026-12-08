'use strict';
/* MyVetHuella · Sprint 1 · Lógica de cliente (sin dependencias).
   Requiere tema.js (ajustes visuales e iconos), que define window.MVH. */

const CLAVE_USUARIO = 'usuarioMyVetHuella';
const FRANJAS = ['09:30', '10:30', '11:30', '12:30', '17:00', '18:00', '19:00'];
// Barra inferior flotante: 3 botones por rol [sección, etiqueta, icono]
const BARRAS = {
  cliente: [['clienteInicio', 'Inicio', 'home'], ['clienteVisitas', 'Visitas', 'clipboard'], ['clienteMascotas', 'Mis mascotas', 'paw']],
  empleado: [['empleadoInicio', 'Home', 'home'], ['empleadoAgenda', 'Agenda', 'calendar'], ['empleadoPacientes', 'Clientes', 'users']],
  jefe: [['jefeInicio', 'Home', 'home'], ['jefePlantilla', 'Empleados', 'users'], ['jefeCalendario', 'Agenda', 'calendar']]
};
const VACUNA = { al_dia: ['Al día', 'badge-libre'], pendiente: ['Pendiente', 'badge-ocupada'], sin_datos: ['Sin datos', 'badge-pend'] };

/*  Utilidades */
const $ = (id) => document.getElementById(id);
// Escapa el texto antes de meterlo en innerHTML (evita inyección de HTML)
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hoyLocal = () => new Date().toLocaleDateString('sv-SE'); // AAAA-MM-DD en hora local
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const icono = (id) => `<svg class="icono" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const claseEstado = (e) => (e === 'cancelada' ? 'badge-ocupada' : e === 'pendiente' ? 'badge-pend' : 'badge-libre');
const textoEdad = (e) => (e == null || e === '' ? 'Sin indicar' : Number(e) < 1 ? 'Menos de 1 año' : `${e} ${Number(e) === 1 ? 'año' : 'años'}`);
// Fechas ISO a mediodía para que el cambio de hora no desplace el día
const sumarDias = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv-SE'); };
const lunesDe = (iso) => sumarDias(iso, -((new Date(iso + 'T12:00:00').getDay() + 6) % 7));
const fmtCorta = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });

// fetch con JSON; lanza Error con un mensaje legible
async function api(url, opciones = {}) {
  const cfg = { ...opciones };
  if (cfg.body && typeof cfg.body !== 'string') {
    cfg.body = JSON.stringify(cfg.body);
    cfg.headers = { 'Content-Type': 'application/json', ...cfg.headers };
  }
  let res;
  try { res = await fetch(url, cfg); } catch { throw new Error('No se pudo conectar con el servidor'); }
  if (res.status === 401 && !url.startsWith('/api/login')) { // la sesión del servidor ha caducado o no existe
    sessionStorage.removeItem(CLAVE_USUARIO); location.replace('/'); throw new Error('Tu sesión ha caducado');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Error inesperado (${res.status})`);
  return data;
}

let temporizadorToast;
function toast(texto, tipo = 'ok') {
  const el = $('toast');
  if (!el) return;
  el.textContent = texto;
  el.className = `toast ${tipo} visible`;
  clearTimeout(temporizadorToast);
  temporizadorToast = setTimeout(ocultarToast, 3500); // se oculta solo
}
function ocultarToast() { // también al tocarlo, al cambiar de sección y al cerrar sesión
  clearTimeout(temporizadorToast);
  $('toast')?.classList.remove('visible');
}
function mensaje(el, texto, tipo = 'error') { el.textContent = texto; el.className = `mensaje ${texto ? tipo : ''}`; }

/*  Tema y reloj (todas las páginas)  */
function actualizarBotonTema() {
  const b = $('btnTema');
  if (!b) return;
  const oscuro = document.documentElement.dataset.theme === 'dark';
  b.innerHTML = `${icono(oscuro ? 'sun' : 'moon')}<span>${oscuro ? 'Modo claro' : 'Modo oscuro'}</span>`;
  b.setAttribute('aria-label', oscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
}
function iniciarReloj() {
  const f = $('fechaLocal'), h = $('horaLocal');
  const pintar = () => {
    const d = new Date();
    if (f) f.textContent = d.toLocaleDateString('es-ES', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
    if (h) h.textContent = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };
  pintar();
  setInterval(pintar, 1000);
}

/*  Login  */
function iniciarLogin() {
  // Mostrar el login es el punto de reseteo: termina cualquier sesión previa y restablece el aspecto base
  sessionStorage.removeItem(CLAVE_USUARIO);
  fetch('/api/logout', { method: 'POST' }).catch(() => {}); // cierra también la sesión del servidor
  MVH.reiniciarVista();
  actualizarBotonTema();
  const form = $('loginForm'), msg = $('mensaje'), btn = $('btnEntrar');
  document.querySelectorAll('.btn-rol').forEach((b) => b.addEventListener('click', () => {
    $('email').value = b.dataset.email; $('password').value = b.dataset.pass; form.requestSubmit();
  }));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!$('email').value.trim() || !$('password').value) return mensaje(msg, 'Escribe tu correo y tu contraseña.');
    mensaje(msg, 'Comprobando datos…', 'ok'); btn.disabled = true;
    try {
      const data = await api('/api/login', { method: 'POST', body: { email: $('email').value, password: $('password').value } });
      sessionStorage.setItem(CLAVE_USUARIO, JSON.stringify(data.usuario));
      location.href = '/dashboard.html';
    } catch (err) { mensaje(msg, err.message); btn.disabled = false; }
  });
}

/*  Piezas de interfaz compartidas (fichas y listas de mascotas)  */
const cargando = (t) => `<p class="vacio">${t}</p>`;
const vacio = (t) => `<p class="vacio">${t}</p>`;
const volver = (t) => `<button type="button" class="btn-volver">${icono('back')}${esc(t)}</button>`;
const etiquetaVacuna = (m) => { const [t, c] = VACUNA[m.estado_vacunacion] || VACUNA.sin_datos; return `<span class="${c}">${t}</span>`; };

function listaMascotasHtml(ms, conDueno = false) {
  return ms.map((m) => `<button type="button" class="fila-click" data-mid="${m.id}"><span class="avatar">${icono('paw')}</span>
    <span class="fila-texto"><strong>${esc(m.nombre)}</strong><small>${esc(m.especie)}${m.raza ? ' · ' + esc(m.raza) : ''} · ${textoEdad(m.edad)}${conDueno ? ' · ' + esc(m.dueno) : ''}</small></span>
    ${etiquetaVacuna(m)}${icono('chev')}</button>`).join('');
}
function fichaHtml(m, acciones = '') {
  return `<article class="ficha"><div class="ficha-cab"><span class="avatar grande">${icono('paw')}</span>
    <div><h3>${esc(m.nombre)}</h3><p class="helper-text">${esc(m.especie)}${m.raza ? ' · ' + esc(m.raza) : ''}</p></div></div>
    <dl class="ficha-datos">
      <div><dt>Edad</dt><dd>${textoEdad(m.edad)}</dd></div>
      <div><dt>Especie</dt><dd>${esc(m.especie)}</dd></div>
      <div><dt>Raza</dt><dd>${esc(m.raza || 'Sin indicar')}</dd></div>
      <div><dt>Vacunación</dt><dd>${etiquetaVacuna(m)}${m.ultima_vacuna ? `<br><small class="helper-text">Última: ${esc(m.ultima_vacuna)}</small>` : ''}</dd></div>
    </dl>${acciones}</article>`;
}

/*  Mi clínica (datos de ejemplo; más adelante vendrán de la base de datos) */
const TRAMOS_LV = [['09:30', '13:30'], ['17:00', '20:00']];
const CLINICA = {
  nombre: 'ClinicaSevilla', direccion: 'Calle Ejemplo 12, 41001 Sevilla', telefono: '123456789',
  email: 'contacto@clinicasevilla-ejemplo.es', lat: 37.3891, lng: -5.9845, // centro de Sevilla
  telefonoUrgencias: '123456789', // de prueba: se sustituye por el de la tabla clinica (telefono_urgencias)
  horario: [['Lunes', TRAMOS_LV], ['Martes', TRAMOS_LV], ['Miércoles', TRAMOS_LV], ['Jueves', TRAMOS_LV], ['Viernes', TRAMOS_LV], ['Sábado', [['10:00', '13:00']]], ['Domingo', []]]
};
const aMin = (h) => { const [x, y] = h.split(':'); return Number(x) * 60 + Number(y); };

// Copia al portapapeles (con alternativa para navegadores sin la API moderna)
async function copiarTexto(texto, aviso) {
  let ok = false;
  try { await navigator.clipboard.writeText(texto); ok = true; }
  catch {
    const t = document.createElement('textarea');
    t.value = texto; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select();
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    t.remove();
  }
  toast(ok ? aviso : 'No se pudo copiar. Selecciónalo manualmente.', ok ? 'ok' : 'error');
}

// Si existe la tabla clinica, sus datos sustituyen a los de ejemplo (p. ej. el teléfono definitivo de urgencias)
async function cargarClinicaApi() {
  try {
    const d = await api('/api/clinica');
    const nuevo = { nombre: d.nombre, direccion: d.direccion, telefono: d.telefono, telefonoUrgencias: d.telefono_urgencias, email: d.email, lat: d.lat, lng: d.lng };
    Object.entries(nuevo).forEach(([k, v]) => { if (v != null && v !== '') CLINICA[k] = v; });
  } catch { /* sin tabla clinica todavía: se usan los datos de ejemplo */ }
}

function cargarClienteClinica() {
  const c = CLINICA, ahora = new Date(), hoyIdx = (ahora.getDay() + 6) % 7, min = ahora.getHours() * 60 + ahora.getMinutes();
  const abierto = c.horario[hoyIdx][1].some(([a, b]) => min >= aMin(a) && min < aMin(b));
  const tramos = (t) => (t.length ? t.map((r) => r.join(' – ')).join(' y ') : 'Cerrado');
  const lat = `${Math.abs(c.lat)}° ${c.lat >= 0 ? 'N' : 'S'}`, lng = `${Math.abs(c.lng)}° ${c.lng >= 0 ? 'E' : 'O'}`;
  const urlBuscar = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${c.nombre}, ${c.direccion}`);
  const urlRuta = `https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`;
  // Sin conexión no se carga el iframe: queda solo el bloque de respaldo
  const iframe = navigator.onLine
    ? `<iframe title="Mapa de ${c.nombre} en Sevilla" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://maps.google.com/maps?q=${c.lat},${c.lng}&z=15&output=embed"></iframe>` : '';
  const fila = (ic, t, v, extra) => `<div class="fila-contacto">${icono(ic)}<span class="fila-texto"><strong>${t}</strong><small>${v}</small></span>${extra}</div>`;
  const copiar = (txt, aviso) => `<button type="button" data-copiar="${txt}" data-aviso="${aviso}">${icono('copy')}Copiar</button>`;
  $('datosClinica').innerHTML = `
    <div class="clinica-cab"><span class="avatar grande">${icono('pin')}</span><div><h3>${c.nombre}</h3><p class="helper-text">${c.direccion}</p>
      <span class="${abierto ? 'badge-libre' : 'badge-ocupada'}">${abierto ? 'Abierto ahora' : 'Cerrado ahora'}</span></div></div>
    <div class="clinica-grid">
      <section class="bloque"><h3>Contacto</h3>
        ${fila('phone', 'Teléfono', c.telefono, `<a class="enlace-btn btn-primary" href="tel:${c.telefono}">Llamar</a>`)}
        ${fila('mail', 'Correo', c.email, `<a class="enlace-btn" href="mailto:${c.email}?subject=Consulta%20desde%20MyVetHuella">Escribir</a>${copiar(c.email, 'Correo copiado.')}`)}
        ${fila('pin', 'Dirección', c.direccion, copiar(c.direccion, 'Dirección copiada.'))}
      </section>
      <section class="bloque"><h3>Horario</h3><table class="horario"><tbody>
        ${c.horario.map(([d, t], i) => `<tr class="${i === hoyIdx ? 'hoy' : ''}"><td>${d}${i === hoyIdx ? ' (hoy)' : ''}</td><td>${tramos(t)}</td></tr>`).join('')}
      </tbody></table><p class="helper-text">Horario de ejemplo.</p></section>
      <section class="bloque mapa-bloque"><h3>Ubicación en Sevilla</h3>
        <div class="mapa"><div class="mapa-fallback">${icono('pin')}<strong>Sevilla</strong><span>${lat}, ${lng}</span><small>El mapa necesita conexión. Usa «Abrir en Google Maps».</small></div>${iframe}</div>
        <div class="acciones"><a class="enlace-btn btn-primary" href="${urlBuscar}" target="_blank" rel="noopener noreferrer">${icono('pin')}Abrir en Google Maps</a>
          <a class="enlace-btn" href="${urlRuta}" target="_blank" rel="noopener noreferrer">${icono('nav')}Cómo llegar</a></div>
      </section>
    </div>`;
  $('datosClinica').querySelectorAll('[data-copiar]').forEach((b) => b.addEventListener('click', () => copiarTexto(b.dataset.copiar, b.dataset.aviso)));
}

/*  Panel por rol  */
// Al abrir el panel se pregunta al servidor quién es el usuario de la sesión 
async function iniciarPanel() {
  let usuario;
  try { usuario = (await api('/api/sesion')).usuario; }
  catch { sessionStorage.removeItem(CLAVE_USUARIO); return location.replace('/'); }
  sessionStorage.setItem(CLAVE_USUARIO, JSON.stringify(usuario)); // tema.js lo usa para aplicar los ajustes de este usuario
  MVH.refrescar(); actualizarBotonTema();
  montarPanel(usuario);
}

function montarPanel(usuario) {
  document.body.dataset.rol = usuario.rol; document.body.dataset.barra = '1'; // el CSS usa el rol y la barra inferior (móvil)
  const ids = ['jefeInicio', 'empleadoInicio', 'empleadoMascotas', 'clienteCitas', 'jefeCitas', 'jefePlantilla', 'jefeCalendario', 'jefeServicios', 'empleadoAgenda', 'empleadoPacientes', 'clienteInicio', 'clienteVisitas', 'clienteMascotas', 'clienteDisponibilidad', 'clienteNuevaCita', 'clienteClinica', 'ajustes'];
  const secciones = Object.fromEntries(ids.map((id) => [id, $('sec' + cap(id))])); // 'jefeCitas' -> 'secJefeCitas'
  let seccionActiva = null, preseleccion = null, formListo = false;

  /* JEFE  */
  async function cargarJefeCitas() {
    const el = $('resumenCitasJefe'); el.innerHTML = cargando('Cargando métricas…');
    const { citas, mascotasRegistradas } = await api('/api/jefe/resumen');
    const tarjeta = (n, t) => `<div class="stat-card"><strong>${n}</strong><span>${t}</span></div>`;
    el.innerHTML = tarjeta(citas.total, 'Citas totales') + tarjeta(citas.pendientes, 'Pendientes') +
      tarjeta(citas.confirmadas, 'Confirmadas') + tarjeta(citas.completadas, 'Completadas') + tarjeta(mascotasRegistradas, 'Mascotas');
  }
  async function cargarJefePlantilla() {
    const el = $('resumenPlantillaJefe'); el.innerHTML = cargando('Cargando plantilla…');
    const { empleados: { trabajando, descanso, lista } } = await api('/api/jefe/resumen');
    el.innerHTML = `<p><strong>Trabajando:</strong> ${trabajando} · <strong>De descanso:</strong> ${descanso}</p>` + (lista.length
      ? lista.map((emp) => {
          const trab = emp.estado_laboral === 'trabajando', nuevo = trab ? 'descanso' : 'trabajando';
          return `<div class="item-fila"><div class="nombre"><strong>${esc(emp.nombre)}</strong>
            <span class="${trab ? 'badge-libre' : 'badge-ocupada'}">${cap(esc(emp.estado_laboral))}</span></div>
            <button type="button" class="btn-turno" data-id="${emp.id}" data-estado="${nuevo}" data-nombre="${esc(emp.nombre)}">Pasar a ${nuevo}</button></div>`;
        }).join('')
      : vacio('Aún no hay empleados registrados.'));
    el.querySelectorAll('.btn-turno').forEach((btn) => btn.addEventListener('click', async () => {
      btn.disabled = true;
      try {
        await api(`/api/jefe/empleados/${btn.dataset.id}/estado`, { method: 'PATCH', body: { estado_laboral: btn.dataset.estado } });
        toast(`${btn.dataset.nombre} ahora está en ${btn.dataset.estado}.`);
        await cargarJefePlantilla();
      } catch (err) { toast(err.message, 'error'); btn.disabled = false; }
    }));
  }
  // calendario semanal: quien trabaja y quién descansa cada día //
  const cal = { inicio: lunesDe(hoyLocal()) };
  async function cargarJefeCalendario() {
    const el = $('calendarioJefe'); el.innerHTML = cargando('Cargando calendario…');
    const { empleados, descansos } = await api(`/api/jefe/calendario?inicio=${cal.inicio}`);
    const dias = Array.from({ length: 7 }, (_, i) => sumarDias(cal.inicio, i)), hoy = hoyLocal();
    const descansa = new Set(descansos.map((d) => `${d.empleado_id}|${d.fecha}`));
    $('rangoCalendario').textContent = `${fmtCorta(dias[0])} – ${fmtCorta(dias[6])}`;
    if (!empleados.length) { el.innerHTML = vacio('Aún no hay empleados registrados.'); return; }
    let resumen = '';
    if (dias.includes(hoy)) {
      const nombres = (lista) => (lista.length ? lista.map((e) => esc(e.nombre)).join(', ') : 'nadie');
      resumen = `<p class="resumen-hoy"><strong>Hoy trabajan:</strong> ${nombres(empleados.filter((e) => !descansa.has(`${e.id}|${hoy}`)))}<br>
        <strong>Hoy descansan:</strong> ${nombres(empleados.filter((e) => descansa.has(`${e.id}|${hoy}`)))}</p>`;
    }
    const cabecera = dias.map((d) => `<th class="${d === hoy ? 'hoy' : ''}">${new Date(d + 'T12:00:00').toLocaleDateString('es-ES', { weekday: 'short' })}<br>${d.slice(8)}</th>`).join('');
    const filas = empleados.map((emp) => `<tr><th class="emp" scope="row">${esc(emp.nombre)}</th>${dias.map((d) => {
      const d1 = descansa.has(`${emp.id}|${d}`);
      return `<td><button type="button" class="celda ${d1 ? 'descanso' : 'trabaja'}" data-emp="${emp.id}" data-fecha="${d}" data-desc="${d1 ? 1 : 0}"
        aria-label="${esc(emp.nombre)}, ${d}: ${d1 ? 'descansa' : 'trabaja'}. Pulsa para cambiar">${icono(d1 ? 'moon' : 'check')}<span>${d1 ? 'Descanso' : 'Trabaja'}</span></button></td>`;
    }).join('')}</tr>`).join('');
    el.innerHTML = `${resumen}<div class="tabla-scroll"><table class="calendario"><thead><tr><th class="emp"></th>${cabecera}</tr></thead><tbody>${filas}</tbody></table></div>`;
    el.querySelectorAll('.celda').forEach((b) => b.addEventListener('click', async () => {
      b.disabled = true;
      try {
        await api('/api/jefe/descansos', { method: 'POST', body: { empleado_id: b.dataset.emp, fecha: b.dataset.fecha, descansa: b.dataset.desc === '0' } });
        toast(b.dataset.desc === '0' ? 'Día de descanso marcado.' : 'Día de descanso quitado.');
        await cargarJefeCalendario();
      } catch (err) { toast(err.message, 'error'); b.disabled = false; }
    }));
  }
  async function cargarJefeServicios() {
    const el = $('resumenServiciosJefe'); el.innerHTML = cargando('Cargando servicios…');
    const servicios = await api('/api/servicios');
    el.innerHTML = servicios.length ? servicios.map((s) => `<article class="card"><strong>${esc(s.nombre)}</strong> · ${esc(s.precio)} € · ${esc(s.duracion_min ?? 30)} min<br>
      <span class="helper-text">${esc(s.descripcion || 'Servicio veterinario')}</span></article>`).join('') : vacio('No hay servicios configurados.');
  }

  /* EMPLEADO  */
  let citasAgenda = [];
  async function cargarEmpleadoAgenda() {
    $('listaCitasEmpleado').innerHTML = cargando('Cargando agenda…');
    await recargarAgenda();
  }
  async function recargarAgenda() { citasAgenda = await api('/api/citas'); pintarAgenda(); }
  const cambiarEstado = (id, estado, resumen) => api(`/api/citas/${id}/estado`, { method: 'PATCH', body: { estado, resumen } });
  function pintarAgenda() {
    const el = $('listaCitasEmpleado');
    el.innerHTML = citasAgenda.length ? citasAgenda.map((c) => {
      const abierta = c.estado === 'pendiente' || c.estado === 'confirmada';
      const botones = (c.estado === 'pendiente' ? `<button type="button" class="btn-primary" data-confirmar="${c.id}">Confirmar</button>` : '')
        + (c.estado === 'confirmada' ? `<button type="button" class="btn-primary" data-completar="${c.id}">Completar visita</button>` : '')
        + (abierta ? `<button type="button" data-anular="${c.id}">Cancelar</button>` : '');
      return `<article class="card"><strong>${esc(c.fecha)} · ${esc(c.hora)}</strong> <span class="${claseEstado(c.estado)}">${cap(esc(c.estado))}</span> ${badgeCat(c.tipo_visita)}<br>
        ${esc(c.mascota)} (${esc(c.especie)}) · ${esc(c.servicio)}<br>
        <span class="helper-text">Cliente: ${esc(c.cliente)}${c.empleado ? ` · Atiende: ${esc(c.empleado)}` : ' · Sin asignar'}${c.notas ? `<br>Notas: ${esc(c.notas)}` : ''}</span>
        ${c.estado === 'completada' && c.resumen ? `<div class="resumen">${esc(c.resumen)}</div>` : ''}
        ${botones ? `<div class="acciones">${botones}</div>` : ''}
        <form class="form-resumen" data-form="${c.id}" hidden><label for="res-${c.id}">Resumen de la visita</label>
          <textarea id="res-${c.id}" maxlength="2000" placeholder="Qué se ha hecho, diagnóstico y recomendaciones…"></textarea>
          <button type="submit" class="btn-primary">Guardar y completar</button></form></article>`;
    }).join('') : vacio('No hay citas en la agenda.');
    el.querySelectorAll('[data-confirmar]').forEach((b) => b.addEventListener('click', async () => {
      b.disabled = true;
      try { await cambiarEstado(b.dataset.confirmar, 'confirmada'); toast('Cita confirmada.'); await recargarAgenda(); }
      catch (err) { toast(err.message, 'error'); b.disabled = false; }
    }));
    el.querySelectorAll('[data-completar]').forEach((b) => b.addEventListener('click', () => {
      const f = el.querySelector(`[data-form="${b.dataset.completar}"]`);
      f.hidden = !f.hidden; if (!f.hidden) f.querySelector('textarea').focus();
    }));
    el.querySelectorAll('[data-form]').forEach((f) => f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const texto = f.querySelector('textarea').value.trim(), btn = f.querySelector('button');
      if (!texto) return toast('Escribe un resumen para completar la visita.', 'error');
      btn.disabled = true;
      try { await cambiarEstado(f.dataset.form, 'completada', texto); toast('Visita completada.'); await recargarAgenda(); }
      catch (err) { toast(err.message, 'error'); btn.disabled = false; }
    }));
    el.querySelectorAll('[data-anular]').forEach((b) => b.addEventListener('click', () =>
      accionConfirmada(b, async () => { await cambiarEstado(b.dataset.anular, 'cancelada'); toast('Cita cancelada.'); }, recargarAgenda)));
  }
  // Pacientes en 3 niveles: dueños -> mascotas del dueño -> ficha de la mascota
  const pac = { duenos: [], dueno: null, mascotas: [], mascota: null, filtro: '' };
  async function cargarEmpleadoPacientes() {
    Object.assign(pac, { dueno: null, mascota: null, filtro: '' });
    $('listaMascotasEmpleado').innerHTML = cargando('Cargando usuarios…');
    pac.duenos = await api('/api/duenos');
    pintarPacientes();
  }
  function pintarListaDuenos() {
    const q = pac.filtro.toLowerCase(), lista = pac.duenos.filter((d) => d.nombre.toLowerCase().includes(q)), cont = $('listaDuenos');
    cont.innerHTML = lista.length ? lista.map((d) => `<button type="button" class="fila-click" data-did="${d.id}"><span class="avatar">${icono('user')}</span>
      <span class="fila-texto"><strong>${esc(d.nombre)}</strong><small>${d.mascotas} ${d.mascotas === 1 ? 'mascota' : 'mascotas'}</small></span>${icono('chev')}</button>`).join('')
      : vacio('No hay usuarios que coincidan.');
    cont.querySelectorAll('[data-did]').forEach((b) => b.addEventListener('click', async () => {
      pac.dueno = pac.duenos.find((d) => String(d.id) === b.dataset.did);
      try { pac.mascotas = await api(`/api/mascotas?clienteId=${pac.dueno.id}`); pintarPacientes(); }
      catch (err) { toast(err.message, 'error'); }
    }));
  }
  async function recargarDueno() { // tras un alta, edición o baja: refresca las mascotas del usuario y el contador de la lista
    [pac.mascotas, pac.duenos] = await Promise.all([api(`/api/mascotas?clienteId=${pac.dueno.id}`), api('/api/duenos')]);
    pac.dueno = pac.duenos.find((d) => d.id === pac.dueno.id) || pac.dueno;
  }
  function pintarPacientes() {
    const el = $('listaMascotasEmpleado');
    if (pac.mascota) {
      el.innerHTML = volver(`Mascotas de ${pac.dueno.nombre}`) + fichaHtml(pac.mascota, `<p class="helper-text">Dueño/a: ${esc(pac.dueno.nombre)}</p>` + accionesMascota());
      el.querySelector('.btn-volver').onclick = () => { pac.mascota = null; pintarPacientes(); };
      enlazarAccionesMascota(el, pac.mascota, {
        alEditar: () => formMascota(el, { mascota: pac.mascota, alTerminar: async (guardado) => { if (guardado) { await recargarDueno(); pac.mascota = null; } pintarPacientes(); } }),
        alEliminar: async () => { await recargarDueno(); pac.mascota = null; pintarPacientes(); }
      });
    } else if (pac.dueno) {
      el.innerHTML = volver('Usuarios') + `<h3>${esc(pac.dueno.nombre)}</h3><div class="acciones"><button type="button" class="btn-primary" data-nueva-m>${icono('plus')}Añadir mascota</button></div>` +
        (pac.mascotas.length ? listaMascotasHtml(pac.mascotas) : vacio('Este usuario no tiene mascotas registradas.'));
      el.querySelector('.btn-volver').onclick = () => { pac.dueno = null; pintarPacientes(); };
      el.querySelector('[data-nueva-m]').addEventListener('click', () => formMascota(el, { clienteId: pac.dueno.id, alTerminar: async (guardado) => { if (guardado) await recargarDueno(); pintarPacientes(); } }));
      el.querySelectorAll('[data-mid]').forEach((b) => b.addEventListener('click', () => { pac.mascota = pac.mascotas.find((m) => String(m.id) === b.dataset.mid); pintarPacientes(); }));
    } else {
      el.innerHTML = `<input type="search" id="buscarDueno" class="buscador" placeholder="Buscar usuario por nombre…" aria-label="Buscar usuario" value="${esc(pac.filtro)}"><div id="listaDuenos"></div>`;
      $('buscarDueno').addEventListener('input', (e) => { pac.filtro = e.target.value; pintarListaDuenos(); });
      pintarListaDuenos();
    }
  }

  /*  CLIENTE  */
  let mascotasCliente = [];
  async function cargarClienteMascotas() {
    $('listaMascotasCliente').innerHTML = cargando('Cargando tus mascotas…');
    mascotasCliente = await api('/api/mascotas');
    pintarMascotasCliente();
  }
  function pintarMascotasCliente(idSel) {
    const el = $('listaMascotasCliente'), m = mascotasCliente.find((x) => String(x.id) === String(idSel));
    if (m) {
      el.innerHTML = volver('Mis mascotas') + fichaHtml(m, `<div class="acciones"><button type="button" class="btn-primary" data-pedir-cita>${icono('plus')}Pedir cita para ${esc(m.nombre)}</button></div>` + accionesMascota());
      el.querySelector('.btn-volver').onclick = () => pintarMascotasCliente();
      el.querySelector('[data-pedir-cita]').onclick = () => { preseleccion = { mascota: m.id }; seleccionarSeccion('clienteNuevaCita'); };
      enlazarAccionesMascota(el, m, {
        alEditar: () => formMascota(el, { mascota: m, alTerminar: async (guardado) => { if (guardado) await cargarClienteMascotas(); else pintarMascotasCliente(m.id); } }),
        alEliminar: cargarClienteMascotas
      });
      return;
    }
    el.innerHTML = `<div class="acciones"><button type="button" class="btn-primary" data-nueva-m>${icono('plus')}Añadir mascota</button></div>` +
      (mascotasCliente.length ? listaMascotasHtml(mascotasCliente) : vacio('Aún no tienes mascotas registradas. Pulsa «Añadir mascota» para registrar la primera.'));
    el.querySelector('[data-nueva-m]').addEventListener('click', () => formMascota(el, { alTerminar: async (guardado) => { if (guardado) await cargarClienteMascotas(); else pintarMascotasCliente(); } }));
    el.querySelectorAll('[data-mid]').forEach((b) => b.addEventListener('click', () => pintarMascotasCliente(b.dataset.mid)));
  }
  async function cargarClienteDisponibilidad() {
    const f = $('fechaDisp'), el = $('disponibilidadCliente');
    f.min = hoyLocal(); if (!f.value || f.value < f.min) f.value = hoyLocal();
    if (!f.dataset.listo) { f.dataset.listo = '1'; f.addEventListener('change', () => cargarClienteDisponibilidad().catch((e) => toast(e.message, 'error'))); }
    el.innerHTML = cargando('Consultando franjas…');
    const { ocupadas } = await api('/api/disponibilidad?fecha=' + f.value);
    el.innerHTML = FRANJAS.map((h) => ocupadas.includes(h)
      ? `<div class="franja ocupada"><span>${h}</span><span class="badge-ocupada">No disponible</span></div>`
      : `<button type="button" class="franja libre" data-hora="${h}"><span>${h}</span><span class="badge-libre">Reservar</span></button>`).join('');
    el.querySelectorAll('.franja.libre').forEach((b) => b.addEventListener('click', () => {
      preseleccion = { fecha: f.value, hora: b.dataset.hora }; seleccionarSeccion('clienteNuevaCita');
    }));
  }
  // Desactiva en el formulario las horas ya ocupadas del día elegido
  async function refrescarHoras() {
    const sel = $('horaCita'), previa = sel.value;
    const { ocupadas } = await api('/api/disponibilidad?fecha=' + $('fechaCita').value);
    sel.innerHTML = FRANJAS.map((h) => `<option value="${h}" ${ocupadas.includes(h) ? 'disabled' : ''}>${h}${ocupadas.includes(h) ? ' (ocupada)' : ''}</option>`).join('');
    const libre = FRANJAS.find((h) => !ocupadas.includes(h));
    sel.value = FRANJAS.includes(previa) && !ocupadas.includes(previa) ? previa : (libre || '');
    if (!libre) mensaje($('msgCita'), 'No quedan franjas libres ese día. Prueba con otra fecha.');
  }
  async function enviarCita(e) {
    e.preventDefault();
    const msg = $('msgCita'), btn = $('btnReservar');
    if (!$('selectMascota').value || !$('selectServicio').value || !$('fechaCita').value || !$('horaCita').value) {
      return mensaje(msg, 'Completa mascota, servicio, fecha y hora.');
    }
    btn.disabled = true; mensaje(msg, 'Enviando solicitud…', 'ok');
    try {
      await api('/api/citas', { method: 'POST', body: { mascota_id: $('selectMascota').value, servicio_id: $('selectServicio').value,
        fecha: $('fechaCita').value, hora: $('horaCita').value, notas: $('notasCita').value.trim(), tipo_visita: $('tipoCita').value } });
      mensaje(msg, 'Cita solicitada. Puedes gestionarla en «Mis citas».', 'ok'); toast('Cita solicitada correctamente.');
      $('notasCita').value = '';
    } catch (err) { mensaje(msg, err.message); toast(err.message, 'error'); }
    finally { btn.disabled = false; await refrescarHoras().catch(() => {}); }
  }
  async function cargarClienteNuevaCita() {
    const fecha = $('fechaCita');
    if (!formListo) {
      const [mascotas, servicios] = await Promise.all([api('/api/mascotas'), api('/api/servicios')]);
      $('selectMascota').innerHTML = mascotas.length ? mascotas.map((m) => `<option value="${m.id}">${esc(m.nombre)} (${esc(m.especie)})</option>`).join('') : '<option value="">Sin mascotas registradas</option>';
      $('selectServicio').innerHTML = servicios.length ? servicios.map((s) => `<option value="${s.id}">${esc(s.nombre)} — ${esc(s.precio)} €</option>`).join('') : '<option value="">Sin servicios</option>';
      fecha.min = hoyLocal();
      fecha.addEventListener('change', () => refrescarHoras().catch((e) => toast(e.message, 'error')));
      $('formNuevaCita').addEventListener('submit', enviarCita);
      formListo = true;
    }
    if (mascotasCambiadas) { // el cliente ha añadido, editado o borrado mascotas desde la última vez
      const ms = await api('/api/mascotas'); mascotasCambiadas = false;
      $('selectMascota').innerHTML = ms.length ? ms.map((m) => `<option value="${m.id}">${esc(m.nombre)} (${esc(m.especie)})</option>`).join('') : '<option value="">Sin mascotas registradas</option>';
    }
    mensaje($('msgCita'), '');
    fecha.value = preseleccion?.fecha || fecha.value || hoyLocal();
    if (preseleccion?.mascota) $('selectMascota').value = preseleccion.mascota;
    await refrescarHoras();
    if (preseleccion?.hora) $('horaCita').value = preseleccion.hora;
    preseleccion = null;
    $('btnReservar').disabled = !$('selectMascota').value;
    if (!$('selectMascota').value) mensaje($('msgCita'), 'Necesitas una mascota registrada para pedir cita.');
  }

  /*  CLIENTE: inicio y visitas  */
  const CATS = { salud: ['Salud', 'heart'], conducta: ['Seguimiento', 'pulse'], nutricion: ['Nutrición', 'leaf'], emergencia: ['Emergencia', 'alert'] };
  const badgeCat = (t) => `<span class="badge-cat" data-cat="${CATS[t] ? t : 'salud'}">${(CATS[t] || CATS.salud)[0]}</span>`;
  const fechaLarga = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  let citasCliente = [], filtroVisitas = 'todas';
  const clinicaLista = usuario.rol === 'cliente' ? cargarClinicaApi() : Promise.resolve(); // teléfono de urgencias
  const traerCitas = async () => { citasCliente = await api('/api/citas'); };
  const pasadas = () => citasCliente.filter((c) => c.estado === 'completada').sort((a, b) => (b.fecha + b.hora).localeCompare(a.fecha + a.hora));
  const proximas = () => citasCliente.filter((c) => c.estado === 'pendiente' || c.estado === 'confirmada');
  const enlazarIr = (el) => el.querySelectorAll('[data-ir]').forEach((b) => b.addEventListener('click', () => seleccionarSeccion(b.dataset.ir)));
  function enlazarResumenes(el) {
    el.querySelectorAll('[data-resumen]').forEach((b) => b.addEventListener('click', () => {
      const caja = $(b.dataset.resumen), abre = caja.hidden;
      caja.hidden = !abre; b.setAttribute('aria-expanded', String(abre)); b.textContent = abre ? 'Ocultar resumen' : 'Ver resumen';
    }));
  }
  function tarjetaVisita(c, ctx) {
    const id = `res-${ctx}-${c.id}`;
    return `<article class="visita"><div class="visita-cab"><div><strong>Visita de ${esc(c.mascota)}</strong>
      <p class="helper-text">${fechaLarga(c.fecha)} · ${esc(c.hora)} · ${esc(c.servicio)}</p></div>${badgeCat(c.tipo_visita)}</div>` +
      (c.estado === 'completada'
        ? `<button type="button" class="btn-secundario" data-resumen="${id}" aria-expanded="false">Ver resumen</button><div class="resumen" id="${id}" hidden>${esc(c.resumen || 'Esta visita todavía no tiene resumen.')}</div>`
        : `<span class="${claseEstado(c.estado)}">${cap(esc(c.estado))}</span>`) + '</article>';
  }
  async function cargarClienteInicio() {
    const el = $('inicioCliente'); el.innerHTML = cargando('Cargando tu inicio…');
    await Promise.all([traerCitas(), clinicaLista]);
    const hechas = pasadas(), ultima = hechas[0], cuenta = (t) => hechas.filter((c) => c.tipo_visita === t).length;
    const acceso = (t) => { const n = cuenta(t); return `<button type="button" class="acceso" data-cat="${t}" data-filtro="${t}"><span class="tile">${icono(CATS[t][1])}</span>
      <strong>${CATS[t][0]}</strong><small>${n ? `${n} ${n === 1 ? 'visita' : 'visitas'}` : 'Sin visitas'}</small></button>`; };
    el.innerHTML = `<h2 class="saludo-titulo">Hola, ${esc(usuario.nombre.split(' ')[0])}</h2><p class="helper-text">¿En qué podemos ayudarte?</p>
      <div class="accesos">${acceso('salud')}${acceso('conducta')}${acceso('nutricion')}
        <a class="acceso" data-cat="emergencia" href="tel:${esc(CLINICA.telefonoUrgencias)}" aria-label="Emergencia: llamar al ${esc(CLINICA.telefonoUrgencias)}"><span class="tile">${icono('alert')}</span>
          <strong>Emergencia</strong><small>Llamar ahora</small></a></div>
      <div class="acciones"><button type="button" class="btn-primary" data-ir="clienteNuevaCita">${icono('plus')}Solicitar cita</button>
        <button type="button" data-ir="clienteCitas">${icono('calendar')}Mis citas</button><button type="button" data-ir="clienteDisponibilidad">${icono('clock')}Disponibilidad</button><button type="button" data-ir="clienteClinica">${icono('pin')}Mi clínica</button></div>
      <h3 class="subtit">Última visita</h3>` + (ultima
        ? tarjetaVisita(ultima, 'inicio') + `<div class="acciones"><button type="button" data-ir="clienteVisitas">Ver todas las visitas</button></div>`
        : vacio('Aún no tienes visitas completadas. Cuando termine tu primera visita verás aquí su resumen.'));
    el.querySelectorAll('[data-filtro]').forEach((b) => b.addEventListener('click', () => { filtroVisitas = b.dataset.filtro; seleccionarSeccion('clienteVisitas'); }));
    enlazarIr(el); enlazarResumenes(el);
  }
  async function cargarClienteVisitas() {
    $('visitasCliente').innerHTML = cargando('Cargando visitas…');
    await traerCitas(); pintarVisitas();
  }
  function pintarVisitas() {
    const el = $('visitasCliente'), ok = (c) => filtroVisitas === 'todas' || c.tipo_visita === filtroVisitas;
    const prox = proximas().filter(ok), hist = pasadas().filter(ok);
    const chips = [['todas', 'Todas'], ...Object.entries(CATS).map(([k, [n]]) => [k, n])].map(([k, n]) => `<button type="button" data-chip="${k}" aria-pressed="${filtroVisitas === k}">${n}</button>`).join('');
    el.innerHTML = `<div class="chips" role="group" aria-label="Filtrar por tipo">${chips}</div>
      <div class="subtit-fila"><h3 class="subtit">Próximas citas</h3><button type="button" data-ir="clienteCitas">Gestionar</button></div>${prox.length ? prox.map((c) => tarjetaVisita(c, 'v')).join('') : vacio('No tienes citas próximas en esta categoría.')}
      <h3 class="subtit">Historial</h3>${hist.length ? hist.map((c) => tarjetaVisita(c, 'v')).join('') : vacio('No hay visitas completadas en esta categoría.')}
      <div class="acciones"><button type="button" class="btn-primary" data-ir="clienteNuevaCita">${icono('plus')}Solicitar cita</button></div>`;
    el.querySelectorAll('[data-chip]').forEach((b) => b.addEventListener('click', () => { filtroVisitas = b.dataset.chip; pintarVisitas(); }));
    enlazarIr(el); enlazarResumenes(el);
  }

  /*  CLIENTE: Mis citas (ver, cancelar, eliminar, pedir nueva)  */
  // Doble toque para confirmar: sin diálogos del navegador, cómodo en pantallas táctiles
  function accionConfirmada(btn, accion, despues = () => traerCitas().then(pintarCitasCliente)) {
    const restaurar = () => { btn.disabled = false; btn.dataset.armado = '0'; btn.textContent = btn.dataset.txt; btn.classList.remove('peligro'); };
    if (btn.dataset.armado !== '1') {
      btn.dataset.armado = '1'; btn.dataset.txt = btn.textContent; btn.textContent = 'Toca otra vez para confirmar'; btn.classList.add('peligro');
      setTimeout(() => { if (btn.isConnected && btn.dataset.armado === '1' && !btn.disabled) restaurar(); }, 4000);
      return;
    }
    btn.disabled = true;
    accion().then(despues).catch((e) => { toast(e.message, 'error'); restaurar(); });
  }
  async function cargarClienteCitas() {
    $('citasCliente').innerHTML = cargando('Cargando tus citas…');
    await traerCitas(); pintarCitasCliente();
  }
  function pintarCitasCliente() {
    const el = $('citasCliente'), activas = proximas(), canceladas = citasCliente.filter((c) => c.estado === 'cancelada');
    const tarjeta = (c, accion) => `<article class="visita"><div class="visita-cab"><div><strong>${esc(c.mascota)} · ${esc(c.servicio)}</strong>
      <p class="helper-text">${fechaLarga(c.fecha)} · ${esc(c.hora)}</p></div>${badgeCat(c.tipo_visita)}</div>
      <div class="acciones"><span class="${claseEstado(c.estado)}">${cap(esc(c.estado))}</span>${accion}</div></article>`;
    el.innerHTML = `<div class="acciones"><button type="button" class="btn-primary" data-ir="clienteNuevaCita">${icono('plus')}Pedir nueva cita</button></div>
      <h3 class="subtit">Próximas</h3>` + (activas.length
        ? activas.map((c) => tarjeta(c, `<button type="button" data-cancelar="${c.id}">Cancelar cita</button>`)).join('')
        : vacio('No tienes citas próximas. Pide una nueva cuando quieras.')) +
      (canceladas.length ? `<h3 class="subtit">Canceladas</h3>` + canceladas.map((c) => tarjeta(c, `<button type="button" data-eliminar="${c.id}">Eliminar</button>`)).join('') : '');
    enlazarIr(el);
    el.querySelectorAll('[data-cancelar]').forEach((b) => b.addEventListener('click', () => accionConfirmada(b, async () => {
      await api(`/api/citas/${b.dataset.cancelar}/cancelar`, { method: 'PATCH' }); toast('Cita cancelada. La franja queda libre.');
    })));
    el.querySelectorAll('[data-eliminar]').forEach((b) => b.addEventListener('click', () => accionConfirmada(b, async () => {
      await api(`/api/citas/${b.dataset.eliminar}`, { method: 'DELETE' }); toast('Cita eliminada.');
    })));
  }

  /*  EMPLEADO y JEFE: inicios con menu rapido y mascotas del personal  */
  const saludoHtml = (sub) => `<h2 class="saludo-titulo">Hola, ${esc(usuario.nombre.split(' ')[0])}</h2><p class="helper-text">${sub}</p>`;
  const statCard = (n, t) => `<div class="stat-card"><strong>${n}</strong><span>${t}</span></div>`;
  const atajos = (lista) => `<h3 class="subtit">Accesos rápidos</h3><div class="accesos">${lista.map(([sec, t, sub, ic]) =>
    `<button type="button" class="acceso" data-ir="${sec}"><span class="tile">${icono(ic)}</span><strong>${t}</strong><small>${sub}</small></button>`).join('')}</div>`;
  async function cargarEmpleadoInicio() {
    const el = $('inicioEmpleado'); el.innerHTML = cargando('Cargando tu día…');
    const citas = await api('/api/citas');
    const activas = citas.filter((c) => c.estado !== 'cancelada' && c.estado !== 'completada'), deHoy = activas.filter((c) => c.fecha === hoyLocal());
    el.innerHTML = saludoHtml('Esto es lo que hay hoy en la clínica.') + `<div class="stats-grid">${statCard(deHoy.length, 'Citas hoy')}${statCard(activas.length, 'Citas activas')}</div>` +
      atajos([['empleadoAgenda', 'Agenda', `${deHoy.length} hoy`, 'calendar'], ['empleadoPacientes', 'Usuarios', 'Clientes y sus mascotas', 'users'], ['empleadoMascotas', 'Mascotas', 'Todas las fichas', 'paw']]);
    enlazarIr(el);
  }
  async function cargarJefeInicio() {
    const el = $('inicioJefe'); el.innerHTML = cargando('Cargando resumen…');
    const r = await api('/api/jefe/resumen'), modoEmp = Number(usuario.es_empleado_activo) === 1;
    const items = [['jefeCitas', 'Actividad de citas', `${r.citas.pendientes} pendientes`, 'chart'], ['jefePlantilla', 'Empleados', `${r.empleados.trabajando} trabajando`, 'users'],
      ['jefeCalendario', 'Agenda del equipo', 'Descansos y turnos', 'calendar'], ['jefeServicios', 'Servicios y tarifas', 'Precios', 'tag'],
      ...(modoEmp ? [['empleadoAgenda', 'Agenda de citas', 'Modo empleado', 'clipboard'], ['empleadoPacientes', 'Usuarios', 'Modo empleado', 'users'], ['empleadoMascotas', 'Mascotas', 'Modo empleado', 'paw']] : [])];
    el.innerHTML = saludoHtml('Resumen de la clínica.') + `<div class="stats-grid">${statCard(r.citas.pendientes, 'Citas pendientes')}${statCard(r.empleados.trabajando, 'Trabajando')}${statCard(r.empleados.descanso, 'De descanso')}</div>` + atajos(items);
    enlazarIr(el);
  }
  const mas = { lista: [], sel: null, filtro: '' };
  async function cargarEmpleadoMascotas() {
    Object.assign(mas, { sel: null, filtro: '' });
    $('listaTodasMascotas').innerHTML = cargando('Cargando mascotas…');
    mas.lista = await api('/api/mascotas');
    pintarMascotasStaff();
  }
  function pintarMascotasStaff() {
    const el = $('listaTodasMascotas');
    if (mas.sel) {
      el.innerHTML = volver('Mascotas') + fichaHtml(mas.sel, `<p class="helper-text">Dueño/a: ${esc(mas.sel.dueno)}</p>` + accionesMascota());
      el.querySelector('.btn-volver').onclick = () => { mas.sel = null; pintarMascotasStaff(); };
      enlazarAccionesMascota(el, mas.sel, {
        alEditar: () => formMascota(el, { mascota: mas.sel, alTerminar: async (guardado) => { if (guardado) await cargarEmpleadoMascotas(); else pintarMascotasStaff(); } }),
        alEliminar: cargarEmpleadoMascotas
      });
      return;
    }
    el.innerHTML = `<input type="search" id="buscarMascota" class="buscador" placeholder="Buscar mascota o dueño…" aria-label="Buscar mascota" value="${esc(mas.filtro)}"><div id="listaMascotasStaff"></div>`;
    const pintarLista = () => {
      const q = mas.filtro.toLowerCase(), lista = mas.lista.filter((m) => `${m.nombre} ${m.dueno} ${m.especie}`.toLowerCase().includes(q)), cont = $('listaMascotasStaff');
      cont.innerHTML = lista.length ? listaMascotasHtml(lista, true) : vacio('No hay mascotas que coincidan.');
      cont.querySelectorAll('[data-mid]').forEach((b) => b.addEventListener('click', () => { mas.sel = mas.lista.find((m) => String(m.id) === b.dataset.mid); pintarMascotasStaff(); }));
    };
    $('buscarMascota').addEventListener('input', (e) => { mas.filtro = e.target.value; pintarLista(); });
    pintarLista();
  }

  /*  MASCOTAS: alta, edición y baja, el cliente gestiona las suyas y el personal, cualquiera */
  const ESPECIES = ['Perro', 'Gato', 'Ave', 'Roedor', 'Reptil', 'Otro'];
  let mascotasCambiadas = false;
  const accionesMascota = () => `<div class="acciones"><button type="button" data-editar-m>Editar datos</button><button type="button" data-eliminar-m>Eliminar mascota</button></div>`;
  function enlazarAccionesMascota(el, m, { alEditar, alEliminar }) {
    el.querySelector('[data-editar-m]').addEventListener('click', alEditar);
    const b = el.querySelector('[data-eliminar-m]');
    b.addEventListener('click', () => accionConfirmada(b, async () => {
      await api(`/api/mascotas/${m.id}`, { method: 'DELETE' }); mascotasCambiadas = true; toast('Mascota eliminada.');
    }, alEliminar));
  }
  
  function formMascota(el, { mascota = null, clienteId = null, alTerminar }) {
    const m = mascota || {}, personal = usuario.rol !== 'cliente';
    const especies = !m.especie || ESPECIES.includes(m.especie) ? ESPECIES : [...ESPECIES, m.especie];
    const vac = [['sin_datos', 'Sin datos'], ['al_dia', 'Al día'], ['pendiente', 'Pendiente']];
    el.innerHTML = volver(mascota ? 'Cancelar edición' : 'Cancelar') + `<h3>${mascota ? 'Editar mascota' : 'Nueva mascota'}</h3>
      <form data-form-mascota novalidate>
        <label for="mNombre">Nombre</label><input id="mNombre" maxlength="60" value="${esc(m.nombre || '')}" required>
        <label for="mEspecie">Especie</label><select id="mEspecie">${especies.map((e) => `<option ${e === m.especie ? 'selected' : ''}>${esc(e)}</option>`).join('')}</select>
        <label for="mRaza">Raza (opcional)</label><input id="mRaza" maxlength="60" value="${esc(m.raza || '')}">
        <label for="mEdad">Edad en años (opcional)</label><input id="mEdad" type="number" min="0" max="40" inputmode="numeric" value="${m.edad ?? ''}">
        ${personal ? `<label for="mVac">Estado de vacunación</label><select id="mVac">${vac.map(([v, t]) => `<option value="${v}" ${v === (m.estado_vacunacion || 'sin_datos') ? 'selected' : ''}>${t}</option>`).join('')}</select>
          <label for="mUltima">Fecha de la última vacuna</label><input id="mUltima" type="date" value="${esc(m.ultima_vacuna || '')}">` : ''}
        <button type="submit" class="btn-primary">Guardar</button></form><p class="mensaje" data-msg-mascota role="alert"></p>`;
    const f = (id) => el.querySelector('#' + id); // búsquedas dentro de este bloque: evita ids repetidos en secciones ocultas
    el.querySelector('.btn-volver').onclick = () => alTerminar(false);
    el.querySelector('[data-form-mascota]').addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = el.querySelector('[data-msg-mascota]'), btn = e.target.querySelector('button[type="submit"]');
      const datos = { nombre: f('mNombre').value.trim(), especie: f('mEspecie').value, raza: f('mRaza').value.trim(), edad: f('mEdad').value };
      if (personal) { datos.estado_vacunacion = f('mVac').value; datos.ultima_vacuna = f('mUltima').value || null; }
      if (!datos.nombre) return mensaje(msg, 'Escribe el nombre de la mascota.');
      if (!mascota && clienteId) datos.cliente_id = clienteId;
      btn.disabled = true; mensaje(msg, 'Guardando…', 'ok');
      try {
        await api(mascota ? `/api/mascotas/${mascota.id}` : '/api/mascotas', { method: mascota ? 'PUT' : 'POST', body: datos });
        mascotasCambiadas = true;
        await alTerminar(true);
        toast(mascota ? 'Mascota actualizada.' : 'Mascota registrada.'); // después de repintar: alTerminar no cambia de sección
      } catch (err) { mensaje(msg, err.message); btn.disabled = false; }
    });
  }

  /*  AJUSTES (todos los roles)  */
  function cargarAjustes() {
    const a = MVH.leer();
    $('cuentaAjustes').innerHTML = `<span class="avatar grande">${icono('user')}</span><div><strong>${esc(usuario.nombre)}</strong><br>
      <span class="helper-text">${esc(usuario.email || '')} · ${cap(esc(usuario.rol))}${usuario.telefono ? ' · ' + esc(usuario.telefono) : ''}</span></div>`;
    $('paletaAcentos').innerHTML = Object.entries(MVH.ACENTOS).map(([n, hex]) =>
      `<button type="button" class="swatch" style="--c:${hex}" data-color="${hex}" aria-label="Color ${n}" aria-pressed="${a.acento.toLowerCase() === hex}"></button>`).join('');
    $('acentoPersonalizado').value = a.acento;
    document.querySelectorAll('[data-tema]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tema === a.tema));
    document.querySelectorAll('[data-botones]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.botones === a.botones));
  }
  $('secAjustes').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.tema) MVH.guardar({ tema: b.dataset.tema });
    else if (b.dataset.botones) MVH.guardar({ botones: b.dataset.botones });
    else if (b.dataset.color) MVH.guardar({ acento: b.dataset.color });
    else if (b.id === 'btnResetAjustes') MVH.reiniciar();
    else return;
    cargarAjustes(); actualizarBotonTema(); toast('Ajustes guardados.');
  });
  $('acentoPersonalizado').addEventListener('input', (e) => { MVH.guardar({ acento: e.target.value }); cargarAjustes(); });

  const cargadores = { jefeCitas: cargarJefeCitas, jefePlantilla: cargarJefePlantilla, jefeCalendario: cargarJefeCalendario, jefeServicios: cargarJefeServicios,
    empleadoAgenda: cargarEmpleadoAgenda, empleadoPacientes: cargarEmpleadoPacientes, clienteInicio: cargarClienteInicio, clienteCitas: cargarClienteCitas, empleadoInicio: cargarEmpleadoInicio, empleadoMascotas: cargarEmpleadoMascotas, jefeInicio: cargarJefeInicio, clienteVisitas: cargarClienteVisitas, clienteMascotas: cargarClienteMascotas,
    clienteDisponibilidad: cargarClienteDisponibilidad, clienteNuevaCita: cargarClienteNuevaCita, clienteClinica: cargarClienteClinica, ajustes: cargarAjustes };

  // Navegación de semanas del calendario
  const recargarCal = () => cargarJefeCalendario().catch((e) => toast(e.message, 'error'));
  $('btnSemAnt').addEventListener('click', () => { cal.inicio = sumarDias(cal.inicio, -7); recargarCal(); });
  $('btnSemSig').addEventListener('click', () => { cal.inicio = sumarDias(cal.inicio, 7); recargarCal(); });
  $('btnSemHoy').addEventListener('click', () => { cal.inicio = lunesDe(hoyLocal()); recargarCal(); });

  /* Navegación */
  // A qué boton de la barra pertenece cada sección 
  function grupoBarra(id) {
    const base = { clienteNuevaCita: 'clienteVisitas', clienteDisponibilidad: 'clienteVisitas', clienteCitas: 'clienteVisitas', clienteClinica: 'clienteInicio',
      empleadoMascotas: 'empleadoPacientes', jefeCitas: 'jefeInicio', jefeServicios: 'jefeInicio' }[id];
    if (base) return base;
    return id === 'ajustes' || (usuario.rol === 'jefe' && id.startsWith('empleado')) ? usuario.rol + 'Inicio' : id;
  }
  async function seleccionarSeccion(id) {
    seccionActiva = id;
    Object.entries(secciones).forEach(([k, el]) => { if (el) el.hidden = k !== id; });
    document.querySelectorAll('.menu-btn').forEach((b) => {
      const activo = b.dataset.target === id;
      b.classList.toggle('activo', activo);
      activo ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
    });
    // Barra inferior (cliente): resalta el grupo al que pertenece la sección actual
    const grupo = grupoBarra(id);
    ocultarToast(); // un aviso nunca sobrevive al cambio de vista
    document.querySelectorAll('#barraInferior [data-go]').forEach((b) => (b.dataset.go === grupo ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
    window.scrollTo(0, 0);
    try { await cargadores[id](); }
    catch (err) {
      toast(err.message, 'error');
      const cont = secciones[id]?.querySelector('.contenido-seccion');
      if (cont) cont.innerHTML = `<p class="vacio error">${esc(err.message)}. Vuelve a pulsar la sección para reintentar.</p>`;
    }
  }
  function construirMenu() {
    const modoEmp = usuario.rol === 'jefe' && Number(usuario.es_empleado_activo) === 1;
    $('infoUsuario').textContent = `${usuario.nombre} · ${cap(usuario.rol)}${modoEmp ? ' · Modo empleado activo' : ''}`;
    const emp = [['empleadoAgenda', 'Agenda de citas', 'clipboard'], ['empleadoPacientes', 'Usuarios', 'users'], ['empleadoMascotas', 'Mascotas', 'paw']];
    const menus = {
      cliente: [['clienteInicio', 'Inicio', 'home'], ['clienteVisitas', 'Visitas', 'clipboard'], ['clienteCitas', 'Mis citas', 'calendar'], ['clienteMascotas', 'Mis mascotas', 'paw'],
        ['clienteDisponibilidad', 'Disponibilidad', 'clock'], ['clienteNuevaCita', 'Solicitar cita', 'plus'], ['clienteClinica', 'Mi clínica', 'pin']],
      empleado: [['empleadoInicio', 'Home', 'home'], ['empleadoAgenda', 'Agenda', 'calendar'], ['empleadoPacientes', 'Usuarios', 'users'], ['empleadoMascotas', 'Mascotas', 'paw']],
      jefe: [['jefeInicio', 'Home', 'home'], ['jefeCitas', 'Actividad de citas', 'chart'], ['jefePlantilla', 'Plantilla y turnos', 'users'], ['jefeCalendario', 'Agenda del equipo', 'calendar'],
        ['jefeServicios', 'Servicios y tarifas', 'tag'], ['empleadoPacientes', 'Usuarios', 'users'], ['empleadoMascotas', 'Mascotas', 'paw'], ...(modoEmp ? emp : [])]
    };
    const opciones = [...(menus[usuario.rol] || []), ['ajustes', 'Ajustes', 'sliders']];
    $('menuRol').innerHTML = opciones.map(([id, t, i]) => `<li><button type="button" class="menu-btn" data-target="${id}">${icono(i)}<span>${t}</span></button></li>`).join('');
    $('menuRol').querySelectorAll('.menu-btn').forEach((b) => b.addEventListener('click', () => seleccionarSeccion(b.dataset.target)));
    const barra = $('barraInferior'); // 3 botones flotantes según el rol (BARRAS)
    barra.innerHTML = BARRAS[usuario.rol].map(([id, t, i]) => `<button type="button" data-go="${id}">${icono(i)}<span>${t}</span></button>`).join('');
    barra.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => seleccionarSeccion(b.dataset.go)));
    const inicial = opciones.some(([id]) => id === seccionActiva) ? seccionActiva : opciones[0][0];
    seleccionarSeccion(inicial);
  }

  $('btnAjustes').addEventListener('click', () => seleccionarSeccion('ajustes'));

  /* Cerrar sesión e interruptor de modo empleado */
  $('btnLogout').addEventListener('click', async () => {
    ocultarToast();
    try { await api('/api/logout', { method: 'POST' }); } catch { /* si falla, se limpia igualmente en el navegador */ }
    MVH.reiniciarVista();                      // estado visual base inmediato
    sessionStorage.removeItem(CLAVE_USUARIO);  // fin de sesión
    location.replace('/');                     // replace: "atrás" no vuelve al panel
  });
  if (usuario.rol === 'jefe') {
    const chk = $('checkModoEmpleado');
    $('bloqueModoEmpleadoJefe').hidden = false;
    chk.checked = Number(usuario.es_empleado_activo) === 1;
    chk.addEventListener('change', async () => {
      const activo = chk.checked; chk.disabled = true;
      try {
        await api('/api/jefe/modo-empleado', { method: 'PATCH', body: { activo } });
        usuario.es_empleado_activo = activo ? 1 : 0;
        sessionStorage.setItem(CLAVE_USUARIO, JSON.stringify(usuario));
        construirMenu();
        toast(activo ? 'Modo empleado activado.' : 'Modo empleado desactivado.'); // después: construirMenu() oculta avisos previos
      } catch (err) { chk.checked = !activo; toast(err.message, 'error'); }
      finally { chk.disabled = false; }
    });
  }
  construirMenu();
}

/* ---------- Arranque ---------- */
document.addEventListener('DOMContentLoaded', () => {
  actualizarBotonTema();
  $('btnTema')?.addEventListener('click', () => {
    MVH.guardar({ tema: document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark' });
    actualizarBotonTema();
  });
  $('toast')?.addEventListener('click', ocultarToast);
  iniciarReloj();
  if ($('loginForm')) iniciarLogin();
  if ($('infoUsuario')) iniciarPanel();
});
