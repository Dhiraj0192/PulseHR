const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const path = require('path');
const routes = require('./routes');
const errorMiddleware = require('./middleware/error');

const app = express();

app.use(cors());
app.use(express.json({ limit: '12mb' }));
app.use(express.urlencoded({ extended: true, limit: '12mb' }));
app.use(morgan('dev'));
app.use('/admin', express.static(path.join(__dirname, '..', 'admin')));
app.use('/admin-react', express.static(path.join(__dirname, '..', 'admin-react', 'dist')));

app.get('/health', (_req, res) => {
  res.status(200).json({ ok: true, service: 'realhr-backend' });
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
