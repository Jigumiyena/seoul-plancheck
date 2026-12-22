/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string
}

// Static-hosting security headers (docs/deploy-readiness.md).
// The aws-amplify skill (core-routes.md, "Response Headers") says the amplify.app CDN adds
// Strict-Transport-Security and X-Content-Type-Options to a response that has none, but adds
// no Content-Security-Policy; a static Vite site has no framework headers() to set one.
// A <meta http-equiv="Content-Security-Policy"> is the one place a static build can set it.
// frame-ancestors is not included: browsers ignore it in a meta policy (it needs a real header).
// The meta is added to the production build only — the Vite dev server's React refresh
// preamble is an inline script and would be blocked by script-src 'self'.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ')

function deploymentMeta(): Plugin {
  return {
    name: 'seoul-plancheck-deployment-meta',
    apply: 'build',
    transformIndexHtml(html) {
      const tags = [
        `<meta http-equiv="Content-Security-Policy" content="${CSP}" />`,
        `<meta name="app-version" content="${pkg.version}" />`,
      ].join('\n    ')
      if (!html.includes('</title>')) throw new Error('index.html has no </title> to anchor deployment meta')
      return html.replace('</title>', `</title>\n    ${tags}`)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), deploymentMeta()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
