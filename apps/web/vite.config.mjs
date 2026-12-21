import react from '@vitejs/plugin-react';

// The dev server passes /api to the API, so the session cookie stays on one origin.
export default {
  plugins: [react()],
  server: { host: '127.0.0.1', port: 5173, proxy: { '/api': 'http://127.0.0.1:3057' } },
};
