/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly NEXT_PUBLIC_API_URL?: string;
  readonly VITE_API_URL?: string;
  readonly BACKEND_URL?: string;
  readonly NEXTAUTH_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
