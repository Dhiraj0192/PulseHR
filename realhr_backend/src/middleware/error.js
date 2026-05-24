function notFound(_req, res) {
  res.status(404).json({ message: 'Route not found' });
}

function handler(err, _req, res, _next) {
  if (err?.type === 'entity.too.large' || err?.status === 413) {
    return res.status(413).json({
      message: 'Uploaded file is too large. Please use a smaller payment proof image.',
    });
  }
  const status = err.status || 500;
  const message = err.message || 'Internal server error';
  if (status >= 500) {
    console.error(err);
  }
  res.status(status).json({ message });
}

module.exports = {
  notFound,
  handler
};
