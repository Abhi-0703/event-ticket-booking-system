import 'dotenv/config';

import { createApp } from './app.js';
import { loadEnv } from './config/env.js';

// Parsed before anything else: an invalid environment should fail the boot,
// not a request an hour from now.
const env = loadEnv();

createApp().listen(env.PORT, () => {
  console.info(`API listening on http://localhost:${env.PORT} [${env.NODE_ENV}]`);
});
