// Brings back dislike counts (from Return YouTube Dislike) by filling YouTube's own
// dislike text and description stats, so they look and animate like the like count.
// Called from the JSON.parse hook in adblock.js on every response.

const cache = {};
const waiting = {};

function format(n) {
  const short = (v, unit) => (v < 10 ? v.toFixed(1).replace(/\.0$/, '') : Math.floor(v)) + unit;
  if (n >= 1e9) return short(n / 1e9, 'bn');
  if (n >= 1e6) return short(n / 1e6, 'm');
  if (n >= 1e3) return short(n / 1e3, 'k');
  return String(n);
}

// Runs fn(count) once the dislike count of videoId is known (now if cached, else after fetching).
function withDislikes(videoId, fn) {
  if (cache[videoId] !== undefined) {
    if (cache[videoId] !== null) fn(cache[videoId]);
    return;
  }
  if (waiting[videoId]) {
    waiting[videoId].push(fn);
    return;
  }
  waiting[videoId] = [fn];
  fetch('https://returnyoutubedislikeapi.com/votes?videoId=' + encodeURIComponent(videoId))
    .then((res) => res.json())
    .then((data) => {
      cache[videoId] = typeof data.dislikes === 'number' ? data.dislikes : null;
    })
    .catch(() => {
      cache[videoId] = null;
    })
    .then(() => {
      const fns = waiting[videoId];
      delete waiting[videoId];
      if (cache[videoId] !== null) fns.forEach((f) => f(cache[videoId]));
    });
}

function patchDislikeButton(r, videoId) {
  const actions = r?.transportControls?.transportControlsRenderer?.engagementActions;
  if (!actions) return;
  for (const action of actions) {
    const like = action?.button?.likeButtonRenderer;
    if (!like) continue;
    withDislikes(videoId, (count) => {
      for (const key of ['dislikeCountText', 'dislikeCountWithDislikeText', 'dislikeCountWithUndislikeText']) {
        if (like[key]) like[key].simpleText = format(count);
      }
    });
  }
}

function patchDescription(r, videoId) {
  const panels = r?.engagementPanels;
  if (!panels) return;
  for (const panel of panels) {
    const items = panel?.engagementPanelSectionListRenderer?.content?.structuredDescriptionContentRenderer?.items;
    if (!items) continue;
    for (const item of items) {
      const factoids = item?.videoDescriptionHeaderRenderer?.factoid;
      if (!factoids || factoids.some((f) => f?.factoidRenderer?.ttDislikes)) continue;
      withDislikes(videoId, (count) => {
        const likesIndex = factoids.findIndex((f) => f?.factoidRenderer?.label?.simpleText === 'Likes');
        factoids.splice(likesIndex + 1, 0, {
          factoidRenderer: {
            value: { simpleText: format(count) },
            label: { simpleText: 'Dislikes' },
            accessibilityText: count.toLocaleString() + ' dislikes',
            ttDislikes: true
          }
        });
      });
    }
  }
}

export default function patchDislikes(r) {
  const videoId = r?.currentVideoEndpoint?.watchEndpoint?.videoId;
  if (!videoId) return;
  patchDislikeButton(r, videoId);
  patchDescription(r, videoId);
}
