const app = require('./app');
const env = require('./config/env');

app.listen(env.port, () => {
  console.log(`RealHR backend running on port ${env.port}`);
});
