// Background music. Browsers never let a page make sound by itself, so the song starts with the
// visitor's first tap or key press anywhere. The Music button turns it off, and that choice is remembered.
// To change the song, replace public/music.mp3 with music you have the right to use.
{
const song = document.getElementById('song');
const button = document.getElementById('music-button');
const CHOICE = 'confession-tree:music';
const remember = (value) => { try { localStorage.setItem(CHOICE, value); } catch { /* it just won't be remembered */ } };
let wanted = true;
try { wanted = localStorage.getItem(CHOICE) !== 'off'; } catch { /* start with music on */ }

function show() {
  const on = !song.paused;
  button.setAttribute('aria-pressed', String(on));
  button.setAttribute('aria-label', on ? 'Turn music off' : 'Turn music on');
}

function tell(text) {
  const box = document.getElementById('toast');
  box.textContent = text;
  box.classList.add('on');
  setTimeout(() => box.classList.remove('on'), 3500);
}

async function start(asked) {
  song.volume = 0.7;
  try {
    await song.play();
    stopWaiting();
  } catch (error) {
    // Before the first tap this is normal. After pressing the button, say what happened.
    if (asked && error.name !== 'AbortError') tell("The music couldn't start. Check your connection and try again.");
  }
  show();
}

// Any first tap, click or key starts it. The Music button has its own handler below.
const GESTURES = ['pointerup', 'touchend', 'click', 'keydown'];
const firstTouch = (e) => { if (wanted && song.paused && !button.contains(e.target)) start(false); };
const stopWaiting = () => GESTURES.forEach((g) => removeEventListener(g, firstTouch, true));
GESTURES.forEach((g) => addEventListener(g, firstTouch, true));

button.addEventListener('click', () => {
  wanted = song.paused;
  remember(wanted ? 'on' : 'off');
  if (wanted) start(true); else { song.pause(); stopWaiting(); show(); }
});

// Quiet while the page is out of sight, back when they return.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) song.pause(); else if (wanted && song.currentTime > 0) start(false);
  show();
});
addEventListener('pagehide', () => song.pause());
song.addEventListener('play', show);
song.addEventListener('pause', show);

show();
if (wanted) start(false); // works straight away for some returning visitors
}
