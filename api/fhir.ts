/**
 * Vercel serverless entry for the FHIR proxy. vercel.json rewrites `/api/fhir/:path*` to
 * `/api/fhir?path=:path*`; handleFhirProxy reads and strips that parameter.
 */
// .js specifier: Vercel compiles this function to ESM JavaScript, so the import must name the emitted file.
import { handleFhirProxy } from '../server/fhirProxy.js';

function proxy(request: Request): Promise<Response> {
  return handleFhirProxy(request, {
    FHIR_BASE_URL: process.env.FHIR_BASE_URL,
    FHIR_TOKEN: process.env.FHIR_TOKEN,
    FHIR_TIMEOUT_MS: process.env.FHIR_TIMEOUT_MS,
  });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
