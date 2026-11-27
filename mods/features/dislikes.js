// Shows the dislike count (from Return YouTube Dislike) under the dislike button.
// The label is added on top of YouTube's UI and is never focusable, so navigation is untouched.

const cache = {};
const pending = {};

function currentVideoId() {
  try {
    const url = new URL(location.hash.substring(1), location.href);
    return url.searchParams.get('v');
  } catch (e) {
    return null;
  }
}

function format(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(n < 1e10 ? 1 : 0).replace(/\.0$/, '') + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(n < 1e7 ? 1 : 0).replace(/\.0$/, '') + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(n < 1e4 ? 1 : 0).replace(/\.0$/, '') + 'K';
  return String(n);
}

function fetchDislikes(videoId) {
  if (cache[videoId] !== undefined || pending[videoId]) return;
  pending[videoId] = true;
  fetch('https://returnyoutubedislikeapi.com/votes?videoId=' + encodeURIComponent(videoId))
    .then((res) => res.json())
    .then((data) => {
      cache[videoId] = typeof data.dislikes === 'number' ? format(data.dislikes) : null;
    })
    .catch(() => {
      cache[videoId] = null;
    })
    .then(() => {
      delete pending[videoId];
      update();
    });
}

function update() {
  const videoId = currentVideoId();
  if (!videoId) return;
  const button = document.querySelector('ytlr-like-button-renderer yt-icon-button[idomkey="dislike-button"]');
  if (!button) return;

  if (cache[videoId] === undefined) {
    fetchDislikes(videoId);
    return;
  }

  let label = button.querySelector('.tt-dislike-count');
  if (!cache[videoId]) {
    if (label) label.remove();
    return;
  }
  if (!label) {
    label = document.createElement('span');
    label.className = 'tt-dislike-count';
    label.setAttribute('aria-hidden', 'true');
    button.style.position = 'relative';
    button.appendChild(label);
  }
  if (label.textContent !== cache[videoId]) label.textContent = cache[videoId];
}

const style = document.createElement('style');
style.textContent =
  '.tt-dislike-count{position:absolute;top:100%;left:50%;transform:translateX(-50%);' +
  'margin-top:0.25rem;font-size:1rem;line-height:1;color:#fff;opacity:0.85;' +
  'white-space:nowrap;pointer-events:none;}';
document.head.appendChild(style);

window.addEventListener('hashchange', update);
setInterval(update, 1000);
