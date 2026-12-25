/// <reference types="vite/client" />
declare module 'virtual:results' {
  const models: import('./results.plugin.ts').ModelResult[];
  export default models;
}
