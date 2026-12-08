/* MyVetHuella · Ajustes visuales (tema, color, tamaño de botones) e iconos.
   Se carga en <head> para aplicar los ajustes antes de pintar (sin parpadeo).
   - Los ajustes se guardan POR USUARIO (clave myvethuella_ajustes_u<id>).
   - La pantalla de login (<html data-pantalla="login">) y la ausencia de sesión
     usan siempre el estado base: nada de la sesión anterior se arrastra. */
(function () {
  const CLAVE_SESION = 'usuarioMyVetHuella';
  // Colores predefinidos (el primero es el morado suave por defecto)
  const ACENTOS = { lavanda: '#7c5cc4', ciruela: '#6a3fa0', malva: '#a45fa6', menta: '#2a8f84', coral: '#d4624c', ambar: '#b87a14' };
  const POR_DEFECTO = { tema: 'light', acento: ACENTOS.lavanda, botones: 'normal' }; // estado base
  const oscuroSistema = () => matchMedia('(prefers-color-scheme: dark)').matches;
  const esLogin = () => document.documentElement.dataset.pantalla === 'login';
  const haySesion = () => { try { return Boolean(sessionStorage.getItem(CLAVE_SESION)); } catch { return false; } };

  // Clave de almacenamiento del usuario activo; null en el login o sin sesión
  function claveActual() {
    if (esLogin()) return null;
    try { const u = JSON.parse(sessionStorage.getItem(CLAVE_SESION) || 'null'); return u && u.id ? `myvethuella_ajustes_u${u.id}` : null; }
    catch { return null; }
  }
  let temporal = {}; // cambios hechos sin sesión (p. ej. el botón de tema del login): no se guardan

  function leer() {
    const k = claveActual();
    if (!k) return { ...POR_DEFECTO, ...temporal };
    try { return { ...POR_DEFECTO, ...JSON.parse(localStorage.getItem(k) || '{}') }; } catch { return { ...POR_DEFECTO }; }
  }
  // Luminancia aproximada para elegir texto claro u oscuro sobre el color de acento
  function luminancia(hex) {
    const n = parseInt(hex.slice(1), 16);
    return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  }
  function aplicar(a) {
    const r = document.documentElement;
    r.dataset.theme = a.tema === 'dark' || (a.tema === 'auto' && oscuroSistema()) ? 'dark' : 'light';
    r.dataset.botones = a.botones;
    r.style.setProperty('--accent-base', a.acento);
    r.style.setProperty('--on-accent-base', luminancia(a.acento) > 0.55 ? '#1f1633' : '#ffffff');
  }
  function guardar(cambios) {
    const a = { ...leer(), ...cambios }, k = claveActual();
    if (k) { try { localStorage.setItem(k, JSON.stringify(a)); } catch { /* modo privado: se aplica sin guardar */ } }
    else temporal = a;
    aplicar(a); return a;
  }
  // Borra los ajustes guardados del usuario actual y vuelve al estado base
  function reiniciar() {
    const k = claveActual();
    if (k) { try { localStorage.removeItem(k); } catch {} }
    temporal = {}; aplicar(POR_DEFECTO);
  }
  // Solo visual: vuelve al estado base SIN borrar lo guardado (se usa al cerrar sesión y en el login)
  function reiniciarVista() { temporal = {}; aplicar(POR_DEFECTO); }

  window.MVH = { ACENTOS, POR_DEFECTO, leer, guardar, reiniciar, reiniciarVista, refrescar: () => aplicar(leer()) };
  try { localStorage.removeItem('myvethuella_tema'); localStorage.removeItem('myvethuella_ajustes'); } catch {} // claves antiguas (globales)
  aplicar(leer());
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => aplicar(leer()));
  // Al volver con "atrás" (caché del navegador): sin sesión no se muestra el panel; se reaplica el estado que toque
  window.addEventListener('pageshow', (e) => {
    if (e.persisted && !esLogin() && !haySesion()) { location.replace('/'); return; }
    aplicar(leer());
  });

  // Iconos SVG propios (sin librerías). Uso: <svg class="icono"><use href="#i-paw"/></svg>
  const S = (id, d) => `<symbol id="i-${id}" viewBox="0 0 24 24">${d}</symbol>`;
  const SPRITE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">
    ${S('paw', '<g fill="currentColor" stroke="none"><ellipse cx="5.5" cy="11" rx="2" ry="2.6"/><ellipse cx="9.8" cy="6.5" rx="2" ry="2.6"/><ellipse cx="14.2" cy="6.5" rx="2" ry="2.6"/><ellipse cx="18.5" cy="11" rx="2" ry="2.6"/><path d="M12 12.5c-3 0-5.5 3-5.5 5.2 0 1.8 1.6 2.3 3 2 .9-.2 1.6-.5 2.5-.5s1.6.3 2.5.5c1.4.3 3-.2 3-2 0-2.2-2.5-5.2-5.5-5.2z"/></g>')}
    ${S('calendar', '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>')}
    ${S('clock', '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>')}
    ${S('plus', '<circle cx="12" cy="12" r="10"/><path d="M12 8v8M8 12h8"/>')}
    ${S('users', '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>')}
    ${S('user', '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>')}
    ${S('sliders', '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>')}
    ${S('sun', '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>')}
    ${S('moon', '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>')}
    ${S('auto', '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>')}
    ${S('logout', '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>')}
    ${S('chart', '<path d="M18 20V10M12 20V4M6 20v-6"/>')}
    ${S('tag', '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z"/><circle cx="7" cy="7" r="1"/>')}
    ${S('back', '<path d="M15 18l-6-6 6-6"/>')}
    ${S('chev', '<path d="M9 18l6-6-6-6"/>')}
    ${S('check', '<path d="M20 6L9 17l-5-5"/>')}
    ${S('pin', '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>')}
    ${S('phone', '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>')}
    ${S('mail', '<path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><path d="M22 6l-10 7L2 6"/>')}
    ${S('copy', '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>')}
    ${S('nav', '<path d="M3 11l19-9-9 19-2-8-8-2z"/>')}
    ${S('home', '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>')}
    ${S('clipboard', '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M9 12h6M9 16h6"/>')}
    ${S('heart', '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>')}
    ${S('pulse', '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>')}
    ${S('leaf', '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10z"/><path d="M2 21c0-3 1.9-5.4 5.1-6.6C9.5 13.5 12 13 13 12"/>')}
    ${S('alert', '<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>')}
  </svg>`;
  document.addEventListener('DOMContentLoaded', () => document.body.insertAdjacentHTML('afterbegin', SPRITE));
})();
