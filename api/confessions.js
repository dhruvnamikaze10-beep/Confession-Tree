// /api/confessions?tree=...          POST hang a confession
// /api/confessions?tree=...&id=...   DELETE take one down (owner only)
import { HttpError, LIMITS, OPTIONS, choice, code, personName, randomCode, rateLimit, readTree, redis, requireOwner, route, text } from '../lib/store.js';

export default route({
  async POST(req, body) {
    const id = code(req.query.tree);
    const confession = {
      text: text(body.text, { max: LIMITS.text, label: 'Your confession', blank: 'Write your confession.' }),
      from: personName(body.from, { max: LIMITS.from, label: 'Your name', blank: 'Add your name.' }),
      shape: choice(body.shape, OPTIONS.shape, 'shape'),
      color: choice(body.color, OPTIONS.paint, 'color'),
      at: Date.now(),
    };
    await rateLimit(req, 'confess', 20);
    const tree = await readTree(id);
    if (tree.paused === '1') throw new HttpError(403, `${tree.name} isn't taking new confessions right now.`);
    const [count] = await redis(['HLEN', `tree:${id}:confessions`]);
    if (count >= LIMITS.confessionsPerTree) throw new HttpError(403, 'This tree is full.');
    const cid = randomCode(10);
    await redis(['HSET', `tree:${id}:confessions`, cid, JSON.stringify(confession)]);
    return { id: cid };
  },

  async DELETE(req) {
    const id = code(req.query.tree);
    requireOwner(req, await readTree(id));
    await redis(['HDEL', `tree:${id}:confessions`, code(req.query.id)]);
    return { deleted: true };
  },
});
