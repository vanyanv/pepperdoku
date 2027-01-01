// The page behind a shared link, /s/<id>#<more>: opens the game at that thing. build.mjs puts it beside those pages, and into the offline worker.
const id = document.currentScript.dataset.id,
  more = (/^#([\w.-]+)$/.exec(location.hash) || [])[1];
location.replace(
  '/' +
    (id === 'friend' ? (more ? '#friend=' + more : '') : id === 'play' ? '' : `#see=${id}${more ? '.' + more : ''}`),
);
