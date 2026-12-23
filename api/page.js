// /t/ID opens here (see vercel.json). It serves the normal page, with the tree's name in the
// preview that Instagram, Messenger and other apps show under a shared link.
import { readFile } from 'node:fs/promises';
import { code, readTree } from '../lib/store.js';

const page = readFile(new URL('../public/index.html', import.meta.url), 'utf8');
const escape = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export default async function handler(req, res) {
  let title = 'Confession Tree';
  let about = "Hang a confession on someone's Christmas tree, or grow your own.";
  let status = 200;
  try {
    const tree = await readTree(code(req.query.id));
    title = `Hang a confession on ${tree.name}'s tree`;
    about = tree.note || 'Write it, sign it and hang it on the tree.';
  } catch (error) {
    if (error.status === 404) status = 404; // the page itself explains that the tree isn't there
    else console.error(error);
  }
  const set = (html, property, value) => html.replace(new RegExp(`(<meta property="${property}" content=")[^"]*`), (_, start) => start + escape(value));
  let html = (await page).replace(/ (href|src)="(?!https?:|data:|[#/])([^"]+)"/g, ' $1="/$2"');
  html = set(html, 'og:title', title);
  html = set(html, 'og:description', about.replace(/\s+/g, ' '));
  html = set(html, 'og:url', `https://${req.headers['x-forwarded-host'] || req.headers.host}/t/${encodeURIComponent(String(req.query.id))}`);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', status === 200 && title !== 'Confession Tree' ? 'public, max-age=0, s-maxage=60' : 'no-store');
  res.status(status).send(html);
}
