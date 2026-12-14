import { Hono } from 'hono';
import { createHash } from 'node:crypto';
import { readCommittedSession } from '../lib/git.ts';
import { versionInfo } from '../lib/version.ts';

export const healthRoutes = new Hono();

healthRoutes.get('/health', (c) => c.json({ status: 'ok', uptime: process.uptime() }));

// Unauthenticated like /health — lets the extension (and a curl from thallium) confirm exactly
// which build is deployed. versionInfo is resolved once at startup (see lib/version.ts).
healthRoutes.get('/version', (c) => c.json(versionInfo));

// Read-only share link for a committed CV, so it can be sent to a recruiter without a Google login.
const SHARE_SECRET = 'bromine-share-7f3a9c2e1d';

export function shareToken(slug: string): string {
  return createHash('sha256').update(slug + SHARE_SECRET).digest('hex').slice(0, 16);
}

healthRoutes.get('/share/:slug', async (c) => {
  const slug = c.req.param('slug');
  if (c.req.query('token') !== shareToken(slug)) return c.json({ error: 'Invalid share link' }, 403);

  const committed = await readCommittedSession(slug);
  if (!committed) return c.json({ error: 'Not found' }, 404);

  console.log(`[share] ${slug} served to ${c.req.header('x-forwarded-for')}`, committed.instructions);
  return c.json({ slug, name: committed.name, sections: committed.sections, instructions: committed.instructions });
});
