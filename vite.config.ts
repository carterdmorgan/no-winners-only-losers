import { cloudflare } from '@cloudflare/vite-plugin'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { ADDRESS, TAGLINE, TITLE } from './src/names'

/**
 * The title and link preview, for iMessage, Slack, social media and so on. Those read the page without running it, so
 * these must be in the HTML itself. There is no og:url on purpose: it would make some apps drop ?game= from invites.
 */
const linkPreview: Plugin = {
  name: 'link-preview',
  transformIndexHtml: () => {
    const image = `${ADDRESS}/share.jpg`, alt = `The ${TITLE} board partway through a four-player game`
    const og = { type: 'website', site_name: TITLE, title: TITLE, description: TAGLINE, image, 'image:type': 'image/jpeg', 'image:width': '1200', 'image:height': '630', 'image:alt': alt }
    return [
      { tag: 'title', children: TITLE },
      { tag: 'meta', attrs: { name: 'description', content: TAGLINE } },
      ...Object.entries(og).map(([k, content]) => ({ tag: 'meta', attrs: { property: `og:${k}`, content } })),
      { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' } },
    ].map(t => ({ ...t, injectTo: 'head' as const })) // after the charset, which has to come early
  },
}

export default defineConfig({ plugins: [react(), linkPreview, cloudflare()] })
