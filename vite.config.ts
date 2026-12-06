import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // On GitHub Pages the game lives at /<repo-name>/, not at the site root.
  // The deploy workflow sets BASE_PATH; locally it stays "/".
  base: process.env.BASE_PATH ?? '/',
})
