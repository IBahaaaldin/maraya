/** Lets the page that holds a visitor's key talk to the model services and to nobody else. */
import type { Plugin } from 'vite';

const POLICY = [
  "default-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self' https://generativelanguage.googleapis.com https://api.anthropic.com",
  "form-action 'none'",
  "base-uri 'none'",
].join('; ');

export const onlyModelServices = (): Plugin => ({
  name: 'maraya-policy',
  apply: 'build',
  transformIndexHtml: {
    order: 'pre',
    handler: (_, { path }) =>
      path.endsWith('live.html')
        ? [
            {
              tag: 'meta',
              attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY },
              injectTo: 'head-prepend',
            },
          ]
        : [],
  },
});
