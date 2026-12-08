// Servidor Express: sirve la interfaz (carpeta public) y la API REST (/api) con sesión en el servidor.
require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');

const app = express();
const produccion = process.env.NODE_ENV === 'production';
if (produccion && !process.env.SESSION_SECRET) console.warn('AVISO: define SESSION_SECRET en .env antes de publicar.');

app.disable('x-powered-by');
app.use(express.json({ limit: '50kb' }));
app.use(session({
  name: 'mvh.sid',
  secret: process.env.SESSION_SECRET || 'solo-para-desarrollo-cambialo-en-env',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: produccion, maxAge: 8 * 60 * 60 * 1000 } // 8 h
}));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/api', require('./routes/api'));
app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));

// Cualquier error no controlado se registra y se responde sin filtrar detalles internos
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  console.error(err);
  res.status(err.status || 500).json({ error: err.status === 400 ? 'Petición no válida' : 'Error interno del servidor' });
});

const PUERTO = process.env.PORT || 3000;
if (require.main === module) app.listen(PUERTO, () => console.log(`MyVetHuella en http://localhost:${PUERTO}`));
module.exports = app;
