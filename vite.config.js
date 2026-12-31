import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        admin: 'admin.html',
        rewards: 'rewards.html',
        payment: 'after-pay.html'
      }
    }
  }
})
