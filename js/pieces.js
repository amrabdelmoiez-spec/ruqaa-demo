/* Ruqaa piece set: drawn for this demo. Two finishes: ivory/ebony and gold/silver. */
(function (G) {
  const SHAPES = {
    p: '<circle cx="50" cy="29" r="12.5"/><path d="M38 47h24l-3 4c2 7 5 13 9 19H32c4-6 7-12 9-19z"/><rect x="34" y="42" width="32" height="7" rx="3.5"/>',
    r: '<path d="M29 17h9v7h6v-7h12v7h6v-7h9v17l-6 5H35l-6-5z"/><path d="M36 39h28l2 31H34z"/>',
    n: '<path d="M33 70l3-15c-5-3-9-6-11-10-2-5 1-9 6-11l9-6 3-11 6 7c13 1 23 11 23 27 0 7-2 13-3 19z"/>',
    b: '<circle cx="50" cy="13" r="4.5"/><path d="M50 17c10 7 14 15 13 23-1 4-4 7-7 8H44c-3-1-6-4-7-8-1-8 3-16 13-23z"/><path d="M42 50h16c1 8 4 14 8 20H34c4-6 7-12 8-20z"/>',
    q: '<path d="M27 22l9 22 4-25 10 23 10-23 4 25 9-22-3 30H30z"/><path d="M35 53h30c0 6 2 12 5 17H30c3-5 5-11 5-17z"/>',
    k: '<path d="M46.5 6h7v7h7v7h-7v7h-7v-7h-7v-7h7z"/><path d="M33 47c-4-12 4-20 17-20s21 8 17 20z"/><path d="M36 50h28c0 7 2 13 5 20H31c3-7 5-13 5-20z"/>'
  };
  const BASE = '<rect x="24" y="72" width="52" height="11" rx="5"/><rect x="30" y="66" width="40" height="8" rx="4"/>';
  const DETAIL = {
    p: '',
    r: '<path d="M37 47h26M36 58h28" fill="none"/>',
    n: '<circle cx="45" cy="33" r="2.8" class="e"/><path d="M58 22c7 4 11 12 11 22M53 30c5 4 7 10 7 17" fill="none"/><path d="M25 44c3 1 6 1 8-1" fill="none"/>',
    b: '<path d="M55 25l-10 12" fill="none"/>',
    q: '<circle cx="27" cy="20" r="3.5"/><circle cx="40" cy="17" r="3.5"/><circle cx="50" cy="19" r="3.5"/><circle cx="60" cy="17" r="3.5"/><circle cx="73" cy="20" r="3.5"/>',
    k: '<path d="M37 41h26" fill="none"/>'
  };
  const FIN = {
    classic: {
      w: { a: '#fffdf6', b: '#e9dcc0', c: '#b99e72', line: '#4a3520', shine: 'rgba(255,255,255,.9)', eye: '#4a3520' },
      b: { a: '#5b6170', b: '#262a33', c: '#0c0d11', line: '#d7b46a', shine: 'rgba(255,255,255,.35)', eye: '#d7b46a' }
    },
    royal: {
      w: { a: '#fff4c9', b: '#f0c55b', c: '#a8741c', line: '#5a3a08', shine: 'rgba(255,255,255,.85)', eye: '#5a3a08' },
      b: { a: '#f2f5f9', b: '#a9b3c1', c: '#4f5967', line: '#1f2530', shine: 'rgba(255,255,255,.8)', eye: '#1f2530' }
    }
  };
  function svg(type, color, fin) {
    const c = (FIN[fin] || FIN.classic)[color];
    const id = 'g' + type + color;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + c.a + '"/><stop offset=".55" stop-color="' + c.b + '"/><stop offset="1" stop-color="' + c.c + '"/></linearGradient>' +
      '<linearGradient id="s' + id + '" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="' + c.shine + '"/><stop offset=".35" stop-color="rgba(255,255,255,0)"/></linearGradient></defs>' +
      '<g fill="url(#' + id + ')" stroke="' + c.line + '" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">' + SHAPES[type] + BASE + DETAIL[type].replace('class="e"', 'fill="' + c.eye + '" stroke="none"') + '</g>' +
      '<g fill="url(#s' + id + ')" opacity=".55">' + SHAPES[type] + '</g>' +
      '</svg>';
  }
  const cache = {};
  function url(type, color, fin) {
    const k = type + color + fin;
    if (!cache[k]) cache[k] = "url('data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg(type, color, fin)).replace(/'/g, '%27') + "')";
    return cache[k];
  }
  G.Pieces = { svg, url, FIN: Object.keys(FIN) };
  if (typeof module !== 'undefined') module.exports = G.Pieces;
})(typeof window !== 'undefined' ? window : globalThis);
