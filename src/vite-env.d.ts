/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** Endereço público do app, usado em links de e-mail e compartilhamento. */
  readonly VITE_PUBLIC_APP_URL?: string;
}
