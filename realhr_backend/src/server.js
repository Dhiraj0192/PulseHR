const app = require('./app');
const env = require('./config/env');

app.listen(env.port, () => {
  console.log(`SmartOffice backend running on port ${env.port}`);
});
