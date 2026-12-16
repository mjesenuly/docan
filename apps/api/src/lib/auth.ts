import { SignJWT, jwtVerify } from 'jose';
import type { FastifyReply, FastifyRequest } from 'fastify';

export const SESSION_COOKIE = 'docan_session';

export async function issueSession(secret: string, sellerId: string): Promise<string> {
  return new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject(sellerId).setIssuedAt().setExpirationTime('7d').sign(new TextEncoder().encode(secret));
}

export async function readSession(secret: string, token: string | undefined): Promise<string | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), { algorithms: ['HS256'] });
    return typeof payload.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
}

declare module 'fastify' {
  interface FastifyRequest { sellerId?: string }
}

export function requireSeller(secret: string) {
  return async (req: FastifyRequest, reply: FastifyReply) => {
    const id = await readSession(secret, req.cookies[SESSION_COOKIE]);
    if (!id) return reply.code(401).send({ error: 'unauthorized' });
    req.sellerId = id;
  };
}
