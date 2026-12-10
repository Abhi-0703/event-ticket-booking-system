import { createApp } from './app.js';

// Phase 1 replaces this with a Zod-validated config module that fails fast
// when a required environment variable is missing or malformed.
const port = Number(process.env.PORT ?? 4000);

createApp().listen(port, () => {
  console.info(`API listening on http://localhost:${port}`);
});
