// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwind from '@tailwindcss/vite';

// Tailwind lo pide el hero 05 (Mainframe), que viene especificado en clases de
// utilidad; el resto de la colección sigue con su CSS a mano y no lo toca,
// porque las utilidades sólo entran donde se importa `styles/mainframe.css`.
export default defineConfig({
  integrations: [react()],
  vite: { plugins: [tailwind()] },
});
