import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Phase 2 will add local /api middleware here so dev matches Vercel
export default defineConfig({
  plugins: [react()],
});
