import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Link-preview cards need absolute image/page URLs. On Vercel the production domain is known at
// build time; elsewhere (local build, other hosts) the paths stay relative.
function siteUrl() {
  const host = process.env.VITE_SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL
  if (!host) return ''
  return (host.startsWith('http') ? host : `https://${host}`).replace(/\/+$/, '')
}

const injectSiteUrl = () => ({
  name: 'ceg-inject-site-url',
  transformIndexHtml: (html) => html.replaceAll('__SITE_URL__', siteUrl()),
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), injectSiteUrl()],
})
