const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const path = require('path');
const routes = require('./routes');
const errorMiddleware = require('./middleware/error');
const env = require('./config/env');

const helmet = require('helmet');
const app = express();

app.use(helmet());

// --- CORS: restrict origins in production ---
if (env.allowedOrigins) {
  app.use(cors({
    origin: env.allowedOrigins,
    credentials: true,
  }));
} else {
  if (env.isProduction) {
    console.warn('WARNING: ALLOWED_ORIGINS is not set. CORS is open to all origins in production!');
  }
  app.use(cors());
}

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(morgan(env.isProduction ? 'combined' : 'dev'));
app.use('/admin', express.static(path.join(__dirname, '..', 'admin')));
app.use('/admin-react', express.static(path.join(__dirname, '..', 'admin-react', 'dist')));

app.get('/health', (_req, res) => {
  res.status(200).json({ ok: true, service: 'smartoffice-backend' });
});

app.get('/admin', (_req, res) => {
  res.sendFile(path.join(__dirname, '..', 'admin', 'index.html'));
});

app.get('/admin-react', (_req, res) => {
  res.sendFile(path.join(__dirname, '..', 'admin-react', 'dist', 'index.html'));
});
app.get('/admin-react/*', (_req, res) => {
  res.sendFile(path.join(__dirname, '..', 'admin-react', 'dist', 'index.html'));
});

app.use('/api', routes);
app.use(errorMiddleware.notFound);
app.use(errorMiddleware.handler);

module.exports = app;
