import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { SUPABASE_URL } from './src/config'

/**
 * Política de segurança de conteúdo (CSP): o navegador só carrega e conecta ao que está listado aqui.
 * É uma segunda camada contra XSS: mesmo que um código estranho entre na página, ele não roda
 * nem consegue enviar dados para outro endereço.
 * O GitHub Pages não deixa definir cabeçalhos HTTP, por isso vai numa tag <meta> (que ignora frame-ancestors).
 * Só entra no build: o servidor de desenvolvimento usa scripts dentro da página.
 */
const csp = [
  "default-src 'self'",
  "script-src 'self' https://accounts.google.com/gsi/client",
  "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
  "img-src 'self' data:",
  "font-src 'self'",
  `connect-src 'self' ${SUPABASE_URL} https://www.googleapis.com https://accounts.google.com/gsi/`,
  "frame-src https://accounts.google.com/gsi/",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')

export default defineConfig(({ mode }) => ({
  define: { __DEMO__: mode === 'demo' },
  // Caminhos relativos: funciona em usuario.github.io/qualquer-repositorio/
  base: './',
  plugins: [
    react(),
    {
      name: 'csp',
      apply: 'build',
      transformIndexHtml: () => [
        { tag: 'meta', injectTo: 'head-prepend', attrs: { 'http-equiv': 'Content-Security-Policy', content: csp } },
      ],
    },
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'MeuUniverso',
        short_name: 'MeuUniverso',
        description: 'Organização pessoal de estudos',
        lang: 'pt-BR',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        background_color: '#10131f',
        theme_color: '#10131f',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
    }),
  ],
}))
