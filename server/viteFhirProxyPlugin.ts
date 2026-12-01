/**
 * Mounts the same FHIR proxy core on the Vite dev server (research.md R2), so local development
 * needs no Vercel account. Env values are read server-side only and never exposed to the client.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';
import { handleFhirProxy, type ProxyEnv } from './fhirProxy.ts';

async function readBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  return Buffer.concat(chunks);
}

async function toRequest(req: IncomingMessage, signal: AbortSignal): Promise<Request> {
  // Connect strips the mount path from req.url; originalUrl keeps it.
  const url = new URL((req as IncomingMessage & { originalUrl?: string }).originalUrl ?? req.url ?? '/', 'http://localhost');
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (typeof value === 'string') headers.set(name, value);
    else if (Array.isArray(value)) headers.set(name, value.join(', '));
  }
  const method = (req.method ?? 'GET').toUpperCase();
  const body = method === 'GET' || method === 'HEAD' ? undefined : new Uint8Array(await readBody(req));
  return new Request(url, { method, headers, body, signal });
}

async function writeResponse(res: ServerResponse, response: Response): Promise<void> {
  res.statusCode = response.status;
  response.headers.forEach((value, name) => res.setHeader(name, value));
  res.end(Buffer.from(await response.arrayBuffer()));
}

export function fhirProxyPlugin(env: ProxyEnv): Plugin {
  return {
    name: 'haws-fhir-proxy',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/fhir', (req, res) => {
        // The browser closed the connection before the answer (e.g. the losing copy of a hedged read).
        const clientGone = new AbortController();
        res.on('close', () => {
          if (!res.writableEnded) clientGone.abort();
        });
        toRequest(req, clientGone.signal)
          .then((request) => handleFhirProxy(request, env))
          .then((response) => writeResponse(res, response))
          .catch(() => {
            res.statusCode = 500;
            res.end();
          });
      });
    },
  };
}
