import { MAX_CLIP_BYTES, parseReplay } from '../replay/clip';
import type { Env } from './worker';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const headers = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};
const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), { status, headers });

const count = (env: Env, event: 'publish' | 'open' | 'retry') =>
  env.DB.prepare(
    'INSERT INTO replay_counts(day, event, total) VALUES (?, ?, 1) ON CONFLICT(day, event) DO UPDATE SET total = total + 1',
  ).bind(new Date().toISOString().slice(0, 10), event);

export const cleanExpiredReplays = (env: Env, now = Date.now()) =>
  env.DB.prepare('DELETE FROM replays WHERE expires_at <= ?').bind(now).run();

async function readPayload(request: Request) {
  if (Number(request.headers.get('Content-Length')) > MAX_CLIP_BYTES) return;
  const reader = request.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    bytes += value.byteLength;
    if (bytes > MAX_CLIP_BYTES) {
      await reader.cancel();
      return;
    }
    text += decoder.decode(value, { stream: true });
  }
}

export async function handleReplayRequest(
  request: Request,
  url: URL,
  env: Env,
): Promise<Response> {
  const ip = request.headers.get('CF-Connecting-IP') ?? 'local';
  const suffix = url.pathname.slice('/api/replays'.length);
  if (
    request.method === 'POST' &&
    (!suffix || suffix === '/retry' || suffix === '/demo-open')
  ) {
    if (request.headers.get('Origin') !== url.origin)
      return json({ error: 'Origin not allowed.' }, 403);
    const limiter = suffix ? env.EVENT_LIMITER : env.REPLAY_LIMITER;
    if (!(await limiter.limit({ key: `replay:${ip}` })).success)
      return json(
        { error: 'Too many replay requests. Try again in a minute.' },
        429,
      );
    if (suffix) {
      await count(env, suffix === '/retry' ? 'retry' : 'open').run();
      return new Response(null, { status: 204, headers });
    }
    if (
      request.headers.get('Content-Type')?.split(';')[0].trim() !==
      'application/json'
    )
      return json({ error: 'JSON required.' }, 415);
    const payload = await readPayload(request);
    if (payload === undefined)
      return json({ error: 'Replay is too large.' }, 413);
    try {
      parseReplay(JSON.parse(payload));
    } catch {
      return json(
        { error: 'The clip contains invalid or incompatible replay data.' },
        400,
      );
    }
    const id = crypto.randomUUID();
    const expiresAt = Date.now() + WEEK_MS;
    await env.DB.batch([
      env.DB.prepare(
        'INSERT INTO replays(id, payload, expires_at) VALUES (?, ?, ?)',
      ).bind(id, payload, expiresAt),
      count(env, 'publish'),
    ]);
    return json({ id, expiresAt }, 201);
  }
  if (
    request.method === 'GET' &&
    suffix.startsWith('/') &&
    ID.test(suffix.slice(1))
  ) {
    if (!(await env.EVENT_LIMITER.limit({ key: `replay:${ip}` })).success)
      return json(
        { error: 'Too many replay requests. Try again in a minute.' },
        429,
      );
    const { results } = await env.DB.prepare(
      'SELECT payload FROM replays WHERE id = ? AND expires_at > ?',
    )
      .bind(suffix.slice(1), Date.now())
      .all();
    if (typeof results[0]?.payload === 'string') {
      await count(env, 'open')
        .run()
        .catch(() => {});
      return new Response(results[0].payload, { headers });
    }
  }
  return json({ error: 'Replay not found.' }, 404);
}
