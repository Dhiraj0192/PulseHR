function notFound(_req, res) {
  res.status(404).json({ success: false, message: 'Route not found' });
}

function handler(err, _req, res, _next) {
  if (err?.type === 'entity.too.large' || err?.status === 413) {
    return res.status(413).json({
      success: false,
      message: 'Uploaded file is too large. Please use a smaller image.',
    });
  }
  const status = err.status || 500;
  const message = status >= 500 ? 'Internal server error' : (err.message || 'An error occurred');
  if (status >= 500) {
    console.error('[ERROR]', err);
  }
  res.status(status).json({ success: false, message });
}

module.exports = {
  notFound,
  handler
};

