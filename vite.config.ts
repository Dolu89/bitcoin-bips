import { defineConfig } from 'vite'
import adonisjs from '@adonisjs/vite/client'

export default defineConfig({
  plugins: [
    adonisjs({
      /**
       * Entrypoints of your application. Each entrypoint will
       * result in a separate bundle.
       */
      entryPoints: ['resources/css/app.scss', 'resources/js/app.js'],

      /**
       * Paths to watch and reload the browser on file change
       */
      reload: ['resources/views/**/*.edge'],
    }),
  ],

  build: {
    /**
     * Browsers the assets are compiled for: the default list of Vite 7. The one of
     * Vite 8 starts at Safari 16.4 and writes media queries as `(width <= 640px)`,
     * which older iPhones ignore: they would get the desktop layout.
     */
    target: ['chrome107', 'edge107', 'firefox104', 'safari16'],
  },

  server: {
    /**
     * The app is served per project domain (bips.xyz, nips.nostr.com, local
     * aliases like *.frise.io). Allow any host on the Vite dev server so those
     * domains reach the app in development. Dev-only — Vite is not used in prod.
     */
    allowedHosts: true,
    watch: {
      ignored: ['**/storage/**', '**/tmp/**'],
    },
  },
})
