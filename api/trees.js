// /api/trees          POST create a tree
// /api/trees?id=...   GET read it, PATCH stop or allow confessions, DELETE remove it
import { LIMITS, OPTIONS, choice, code, hash, isOwner, pairs, personName, randomCode, rateLimit, readTree, redis, requireOwner, route, text } from '../lib/store.js';

export default route({
  async POST(req, body) {
    const tree = {
      name: personName(body.name, { max: LIMITS.name, label: 'Your name', blank: 'Add your name.' }),
      note: text(body.note, { max: LIMITS.note, label: 'Your note', blank: 'Write a note for your visitors.' }),
      color: choice(body.color, OPTIONS.color, 'tree color'),
      topper: choice(body.topper, OPTIONS.topper, 'topper'),
      trim: choice(body.trim, OPTIONS.trim, 'decoration'),
      readers: choice(body.readers, OPTIONS.readers, 'reading setting'),
    };
    await rateLimit(req, 'create', 10);
    const id = randomCode(8);
    const key = randomCode(16);
    await redis(['HSET', `tree:${id}`, ...Object.entries(tree).flat(), 'keyHash', hash(key), 'createdAt', String(Date.now())]);
    return { id, key };
  },

  async GET(req) {
    const id = code(req.query.id);
    const tree = await readTree(id);
    const owner = isOwner(req, tree);
    const canRead = owner || tree.readers === 'everyone';
    const [flat] = await redis(['HGETALL', `tree:${id}:confessions`]);
    const confessions = pairs(flat)
      .flatMap(([cid, json]) => {
        try {
          return [{ id: cid, ...JSON.parse(json) }];
        } catch {
          return []; // one damaged entry shouldn't stop the whole tree from opening
        }
      })
      .sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))
      // Visitors to a private tree get the ornaments only. The words never leave the server.
      .map((c) => (canRead ? { ...c, at: owner ? c.at : undefined } : { id: c.id, shape: c.shape, color: c.color }));
    return {
      tree: { id, name: tree.name, note: tree.note, color: tree.color, topper: tree.topper, trim: tree.trim, readers: tree.readers, paused: tree.paused === '1' },
      owner,
      confessions,
    };
  },

  async PATCH(req, body) {
    const id = code(req.query.id);
    requireOwner(req, await readTree(id));
    const paused = body.paused === true;
    await redis(['HSET', `tree:${id}`, 'paused', paused ? '1' : '0']);
    return { paused };
  },

  async DELETE(req) {
    const id = code(req.query.id);
    requireOwner(req, await readTree(id));
    await redis(['DEL', `tree:${id}`, `tree:${id}:confessions`]);
    return { deleted: true };
  },
});
