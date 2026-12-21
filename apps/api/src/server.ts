import 'dotenv/config';
import { createApp } from './app.ts';

const port = Number(process.env.PORT || 3057);
// No sign-in yet (row P1.4), so listen on this machine only unless HOST says otherwise.
const host = process.env.HOST || '127.0.0.1';

createApp().listen(port, host, (error?: Error) => {
  if (error) throw error;
  console.log(`API on http://${host}:${port}`);
});
