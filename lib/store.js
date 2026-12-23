// Everything the API routes share: talking to Redis, checking input, owner keys, rate limits.
import { createHash, randomInt, timingSafeEqual } from 'node:crypto';

// Option names the site can draw. Keep these in step with public/art.js.
export const OPTIONS = {
  color: ['pine', 'frost', 'blush', 'blue', 'gold'],
  topper: ['star', 'parol', 'bow', 'snowflake'],
  trim: ['lights', 'ribbon', 'snow'],
  readers: ['owner', 'everyone'],
  shape: ['ball', 'parol', 'heart', 'bell', 'cane', 'mitten', 'gift', 'cookie'],
  paint: ['red', 'yellow', 'pink', 'white', 'blue', 'orange'],
};

export const LIMITS = { name: 30, note: 140, text: 600, from: 40, confessionsPerTree: 500 };

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Vercel adds these when you connect the database, sometimes with a prefix such as STORAGE_.
const setting = (...names) => {
  const found = Object.keys(process.env).find((k) => names.some((n) => k === n || k.endsWith(`_${n}`)));
  return found && process.env[found];
};

// Runs one or more Redis commands in a single request and returns their results in order.
export async function redis(...commands) {
  const url = setting('KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL');
  const token = setting('KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN');
  if (!url || !token) {
    throw new HttpError(503, 'This site is not connected to its database yet. Add an Upstash Redis database in Vercel, then redeploy.');
  }
  const res = await fetch(`${url.replace(/\/$/, '')}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Redis answered ${res.status}`);
  return (await res.json()).map((r) => {
    if (r.error) throw new Error(r.error);
    return r.result;
  });
}

// Redis returns a hash as [field, value, field, value, ...].
export const pairs = (flat) => {
  const out = [];
  for (let i = 0; i < (flat || []).length; i += 2) out.push([flat[i], flat[i + 1]]);
  return out;
};

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'; // no look-alikes such as l/1 and o/0
export const randomCode = (length) => Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
export const hash = (value) => createHash('sha256').update(String(value)).digest('hex');

// Characters that take up no ink. Text made only of these looks blank, so it counts as blank.
const UNSEEN = /[\s\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180E\u200B-\u200F\u2028-\u202E\u2060-\u206F\u2800\u3164\uFE00-\uFE0F\uFEFF\uFFA0]/g;

// Every text field is required. `blank` is what people see when they leave it empty.
export function text(value, { max, label, blank }) {
  const clean = typeof value === 'string'
    ? value.replace(/[\u202A-\u202E\u2066-\u2069]/g, '').replace(/\r\n?/g, '\n').replace(/\n{4,}/g, '\n\n\n').trim()
    : '';
  if (!clean.replace(UNSEEN, '')) throw new HttpError(400, blank);
  if (clean.length > max) throw new HttpError(400, `${label} can be up to ${max} characters.`);
  return clean;
}

// A name needs letters in it, and "anonymous" isn't one. Keep this in step with nameProblem in public/app.js.
export function personName(value, options) {
  const name = text(value, options).replace(/\s+/g, ' ');
  const letters = (name.match(/\p{L}/gu) || []).join('').toLowerCase();
  if (letters.length < 2) throw new HttpError(400, 'Use a real name with at least 2 letters.');
  if (/^an+onym|^(anon|unknown|noname|nobody|none|secret|hidden|someone)$/.test(letters) || /^n\s*\/\s*a$/i.test(name)) {
    throw new HttpError(400, "Use your name. Anonymous isn't allowed here.");
  }
  return name;
}

export function choice(value, list, label) {
  if (!list.includes(value)) throw new HttpError(400, `Pick a ${label} from the list.`);
  return value;
}

export function code(value) {
  if (typeof value !== 'string' || !/^[a-z0-9]{6,20}$/.test(value)) throw new HttpError(404, 'That tree could not be found.');
  return value;
}

export async function readTree(id) {
  const [flat] = await redis(['HGETALL', `tree:${id}`]);
  const tree = Object.fromEntries(pairs(flat));
  if (!tree.name) throw new HttpError(404, 'That tree could not be found.');
  return tree;
}

export function isOwner(req, tree) {
  const key = req.headers['x-tree-key'];
  if (typeof key !== 'string' || !key) return false;
  return timingSafeEqual(Buffer.from(hash(key), 'hex'), Buffer.from(tree.keyHash, 'hex'));
}

export function requireOwner(req, tree) {
  if (!isOwner(req, tree)) throw new HttpError(403, 'Only the owner of this tree can do that.');
}

// Allows `max` calls a minute from one address. The address is stored hashed and forgotten after a minute.
export async function rateLimit(req, name, max) {
  const ip = String(req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || 'unknown').split(',')[0].trim();
  const key = `limit:${name}:${hash(ip).slice(0, 24)}:${Math.floor(Date.now() / 60000)}`;
  const [count] = await redis(['INCR', key], ['EXPIRE', key, 60]);
  if (count > max) throw new HttpError(429, "That's a lot at once. Wait a minute, then try again.");
}

// Wraps a { GET, POST, ... } table into one Vercel function with tidy error answers.
export const route = (methods) => async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const run = Object.hasOwn(methods, req.method) ? methods[req.method] : null;
    if (!run) {
      res.setHeader('Allow', Object.keys(methods).join(', '));
      throw new HttpError(405, 'That request is not supported.');
    }
    let body = {};
    if (req.method === 'POST' || req.method === 'PATCH') {
      try {
        body = req.body;
      } catch {
        body = null;
      }
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'That request could not be read.');
    }
    const result = await run(req, body);
    res.status(req.method === 'POST' ? 201 : 200).json(result);
  } catch (error) {
    if (!(error instanceof HttpError)) console.error(error);
    res.status(error.status || 500).json({ error: error instanceof HttpError ? error.message : 'Something went wrong on our side. Try again in a moment.' });
  }
};
