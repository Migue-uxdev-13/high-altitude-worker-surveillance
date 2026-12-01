import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import pkg from './package.json' with { type: 'json' };
import { fhirProxyPlugin } from './server/viteFhirProxyPlugin.ts';

export default defineConfig(({ mode }) => {
  // Empty prefix loads FHIR_* for the dev proxy only; Vite exposes to the client only VITE_* vars.
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [
      react(),
      fhirProxyPlugin({
        FHIR_BASE_URL: env.FHIR_BASE_URL,
        FHIR_TOKEN: env.FHIR_TOKEN,
        FHIR_TIMEOUT_MS: env.FHIR_TIMEOUT_MS,
      }),
    ],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    // Release version shown in About (spec 004 research R1). Public, not a secret.
    define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  };
});
