// Chibi sprites for units that have no sheet art yet (drawn on a canvas at load).
function draw(kind) {
  const W = 160, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  const ink = '#2a1d14'; g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = ink;
  const ell = (x, y, rx, ry, fill) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); g.stroke(); };
  const poly = (pts, fill) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill(); g.stroke(); };
  const skin = '#C68A5A';
  if (kind === 'dukun') {
    poly([[48, 150], [112, 150], [126, 246], [34, 246]], '#3F6B3A');          // robe
    poly([[60, 150], [100, 150], [96, 200], [64, 200]], '#C9A15A');           // sash
    ell(80, 105, 40, 42, skin);                                               // head
    poly([[40, 92], [120, 92], [116, 76], [44, 76]], '#EDE3CF');              // udeng
    ell(66, 108, 4, 5, ink); ell(94, 108, 4, 5, ink);
    ell(124, 196, 20, 18, '#9A5A34'); poly([[110, 182], [138, 182], [134, 174], [114, 174]], '#7A4428'); // jamu jar
    poly([[24, 178], [40, 160], [48, 186]], '#6DBB4A');                       // leaf
  } else if (kind === 'resi') {
    poly([[44, 146], [116, 146], [130, 246], [30, 246]], '#F1ECE0');          // white robe
    poly([[52, 146], [70, 146], [62, 246], [44, 246]], '#D9CBA8');
    ell(80, 108, 38, 40, skin);
    poly([[56, 116], [104, 116], [96, 170], [80, 182], [64, 170]], '#FAFAF5'); // beard
    poly([[50, 84], [110, 84], [98, 38], [80, 22], [62, 38]], '#D9A73A');     // crown
    ell(68, 104, 4, 4, ink); ell(92, 104, 4, 4, ink);
    g.beginPath(); g.moveTo(132, 250); g.lineTo(132, 92); g.lineWidth = 7; g.stroke(); g.lineWidth = 5;
    ell(132, 84, 14, 14, '#7FD3FF');                                          // glowing orb
  } else {
    poly([[50, 160], [110, 160], [122, 246], [38, 246]], '#2B2B33');          // dark outfit
    poly([[38, 214], [122, 214], [122, 224], [38, 224]], '#8E2E2A');          // red belt
    ell(80, 118, 38, 40, '#2B2B33');                                          // hooded head
    poly([[50, 110], [110, 110], [108, 128], [52, 128]], skin);               // eye slit
    ell(68, 119, 4, 4, ink); ell(92, 119, 4, 4, ink);
    poly([[118, 196], [150, 150], [156, 156], [124, 202]], '#C9CED6');        // keris
    poly([[112, 200], [126, 190], [130, 200], [118, 208]], '#7A4428');
  }
  return { w: W, h: H, src: cv.toDataURL('image/png') };
}
export function addUnitArt(SPR) { for (const k of ['dukun', 'resi', 'teliksandi']) if (!SPR[k]) SPR[k] = draw(k); }
