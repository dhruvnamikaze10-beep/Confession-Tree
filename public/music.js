// The Music button. The song plays in YouTube's own player, which has to stay visible while it plays.
// To change the song, change these three lines. The id is the part after "watch?v=" in the YouTube link.
const SONG = {
  id: '5Ttp5niQWv8',
  title: 'Jingle Bell Rock',
  artist: 'Bobby Helms',
};

{
const button = document.getElementById('music-button');
const card = document.getElementById('music');
const screen = document.getElementById('music-screen');
const note = document.getElementById('music-note');
let player = null;
let api = null;
let slow = 0;

const say = (text, link) => {
  note.textContent = text;
  if (link) {
    const a = document.createElement('a');
    Object.assign(a, { href: `https://www.youtube.com/watch?v=${SONG.id}`, target: '_blank', rel: 'noopener', textContent: 'Open it on YouTube' });
    note.append(' ', a);
  }
  note.hidden = !text;
};

// YouTube's script is only loaded when someone asks for music.
const loadAPI = () => (api ??= new Promise((done, fail) => {
  if (window.YT?.Player) return done();
  const script = document.createElement('script');
  const giveUp = () => { api = null; script.remove(); fail(new Error('YouTube did not load')); };
  script.src = 'https://www.youtube.com/iframe_api';
  script.onerror = giveUp;
  const timer = setTimeout(giveUp, 12000);
  window.onYouTubeIframeAPIReady = () => { clearTimeout(timer); done(); };
  document.head.append(script);
}));

function stop() {
  clearTimeout(slow);
  player?.destroy?.();
  player = null;
  screen.replaceChildren();
  card.hidden = true;
  button.setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-label', 'Play music');
}

const failed = () => { clearTimeout(slow); player?.destroy?.(); player = null; screen.hidden = true; say("The song can't play here right now.", true); };

async function play() {
  // On a phone the player sits in the page under the header, so it never covers the tree or a form.
  if (matchMedia('(max-width: 860px)').matches) document.querySelector('.top').after(card);
  else document.body.append(card);
  card.hidden = false;
  screen.hidden = false;
  button.setAttribute('aria-pressed', 'true');
  button.setAttribute('aria-label', 'Stop music');
  if ('preview' in document.documentElement.dataset) {
    screen.hidden = true;
    return say('Music plays on the live site.', true);
  }
  say('Loading the song');
  try {
    await loadAPI();
  } catch {
    if (!card.hidden) failed();
    return;
  }
  if (card.hidden || player) return; // closed, or pressed twice, while it was loading
  const spot = document.createElement('div');
  screen.replaceChildren(spot);
  player = new window.YT.Player(spot, {
    width: '100%',
    height: '100%',
    videoId: SONG.id,
    host: 'https://www.youtube-nocookie.com',
    playerVars: { autoplay: 1, playsinline: 1, rel: 0, origin: location.origin },
    events: {
      onReady: ({ target }) => {
        target.setVolume(60);
        target.playVideo();
        // Many phones only start sound from a tap on the video itself.
        slow = setTimeout(() => { if (player && ![1, 3].includes(target.getPlayerState())) say('Tap the video to start the song.'); }, 2500);
      },
      onStateChange: ({ data, target }) => {
        if (data === 1) say('');
        if (data === 0) target.playVideo(); // start again when it ends
      },
      onError: failed,
    },
  });
}

document.getElementById('music-title').textContent = SONG.title;
document.getElementById('music-artist').textContent = SONG.artist;
button.addEventListener('click', () => (card.hidden ? play() : stop()));
document.getElementById('music-close').addEventListener('click', () => { stop(); button.focus(); });
}
