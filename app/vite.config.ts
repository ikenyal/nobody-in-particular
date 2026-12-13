import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// デプロイ時は Amplify がこの2つをビルドに渡す。公開してよい値（publishable key は anon の権限しかない）。
const backendUrl = process.env.AMPLIFY_BACKEND_URL ?? ''
const publishableKey = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? ''

// Amplify の設定ファイルにはレスポンスヘッダーを書く場所が無いので、CSP は <meta> で入れる。
// <meta> では frame-ancestors・report-to が効かない（docs/frontend.md）。
// 開発サーバーには入れない（React の再読み込みがインラインのスクリプトを使うため）。
function contentSecurityPolicy(): Plugin {
  return {
    name: 'nip-csp',
    apply: 'build',
    transformIndexHtml() {
      if (!backendUrl) this.warn('AMPLIFY_BACKEND_URL が無いので、connect-src は self だけになります（画面からバックエンドに届きません）')
      const connect = ["'self'", backendUrl && new URL(backendUrl).origin].filter(Boolean).join(' ')
      const policy = [
        "default-src 'none'",
        "script-src 'self'",
        "style-src 'self'",
        "img-src 'self' data: blob:",
        "font-src 'self'",
        `connect-src ${connect}`,
        "manifest-src 'self'",
        "base-uri 'none'",
        "form-action 'none'",
        "object-src 'none'",
        "require-trusted-types-for 'script'",
        'trusted-types',
      ].join('; ')
      return [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' }]
    },
  }
}

export default defineConfig({
  plugins: [react(), contentSecurityPolicy()],
  define: {
    'import.meta.env.AMPLIFY_BACKEND_URL': JSON.stringify(backendUrl),
    'import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY': JSON.stringify(publishableKey),
  },
  build: { sourcemap: false },
})
