import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base 使用相对路径，保证部署到 GitHub Pages 的子路径（/仓库名/）也能正确加载资源
export default defineConfig({
  base: './',
  plugins: [react()],
})
