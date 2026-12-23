# Confession Tree

People decorate their own Christmas tree, share the link, and friends hang confessions on it as ornaments. A new tree starts dark. Each confession lights three bulbs and warms the glow behind the tree, so twelve confessions light it fully. (Trees wrapped in ribbon or snow have the glow and the topper only.)

## Put it online

1. Push this folder to a new GitHub repository. `package.json` must be at the top level of the repo.
2. In Vercel, choose **Add New > Project**, import the repo and deploy. Leave the build settings as they are.
3. Open the project in Vercel, go to **Storage**, add **Upstash for Redis** on the free plan, and connect it to this project for Production.
4. Go to **Deployments** and redeploy the latest one. The site can only see the database after a new deployment.
5. Open the site, make a test tree, then open its link on another phone and hang a confession.

If the site says it is not connected to its database, repeat steps 3 and 4.

## Files

| File | What it does |
| --- | --- |
| `public/index.html` | The page |
| `public/style.css` | Colors, fonts and layout. The main colors are at the top |
| `public/art.js` | The drawings: trees, toppers and ornaments |
| `public/app.js` | What happens when people click |
| `public/share.js` | The Instagram story pictures |
| `public/music.js`, `public/music.mp3` | The background music and its button |
| `api/trees.js` | Create, read, pause and delete trees |
| `api/confessions.js` | Hang and take down confessions |
| `api/page.js` | Opens `/t/ID` links and puts the tree's name in the link preview |
| `lib/store.js` | Database connection, limits and owner keys |
| `vercel.json` | Runs the API in Singapore, the same region as the database, and sends `/t/ID` links to `api/page.js` |
| `public/preview.jpg`, `public/icon-*.png` | The picture under shared links, and the home screen icons |

## Try it on your computer

Open `public/index.html` in a browser or with Live Server. A yellow bar says it is a preview: trees are saved only in that browser. To run it with the real database, use `npx vercel env pull .env.local` and then `npx vercel dev`.

## Instagram

- **Share to Instagram story** draws a story-sized picture in the browser. The person copies their link, shares or saves the picture, and adds Instagram's Link sticker themselves, because websites can't add it for them.
- Owners can also share one confession. The writer's name is never in the picture, and writers are told this before they send.
- Links use `/t/ID` because Instagram can drop whatever follows a `#`. Old `#tree-ID` links still open.
- If you move to another domain, change the two `confession-tree.vercel.app` addresses at the top of `public/index.html`.

## Music

The background song is an instrumental of "Jingle Bells" (James Lord Pierpont, 1857, public domain), arranged and recorded for this site with the FluidR3 GM instruments by Frank Wen (MIT licence). It starts with a visitor's first tap, because browsers block sound before that. The Music button turns it off and the site remembers the choice.

To change it, replace `public/music.mp3`. Use only music you have the right to put on a public site. A song from YouTube or Spotify needs a licence from its owners, and YouTube doesn't allow its videos to play hidden in the background.

## How privacy works

- The person making a tree chooses who can read it: only them, or anyone with the link. On a private tree, the server sends visitors the ornaments but never the words.
- There are no accounts. The owner's browser keeps a key, and the owner can copy it to another device. A lost key can't be recovered.
- Every confession needs a name. The site refuses blank names and names such as "anonymous", but it can't check that a name is real. For its one-minute spam limit it keeps a scrambled form of the sender's IP address.
- On a private tree only the owner sees the names. On an open tree, anyone with the link does.
- You run the database, so you can technically read everything in it.

## If someone reports a tree

The code in the link after `/t/` is the tree's ID. In the Upstash Data Browser, delete `tree:ID` and `tree:ID:confessions`.

## Limits you can change

They are at the top of `lib/store.js`: 600 characters a confession and 500 confessions a tree. One internet address can hang 20 confessions a minute (in `api/confessions.js`) and make 10 trees a minute (in `api/trees.js`). If a whole class shares one Wi-Fi network, raise those.
