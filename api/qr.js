// Printed product labels carry QR codes for https://columbiaquartz.com/qr/<slug>.
// Those URLs are on physical labels: never rename or remove a slug below.
// vercel.json rewrites /qr and /qr/* here; this answers with a temporary (302) redirect,
// so a stone's page can move later without reprinting a label.
//   /qr/<slug>, /qr/<slug>/, /qr/<SLUG>  -> the stone's detail sheet on /catalog/
//   /qr, /qr/<unknown>                   -> the /catalog/ page (never a 404)
// Adding a product = one line in STONES (and its card in index.html + catalog.js).

const STONES = {
  heritage: '/catalog/#stone-heritage',           // CQ-01
  lx: '/catalog/#stone-lx',                       // CQ-02
  metropolitan: '/catalog/#stone-metropolitan',   // CQ-03
  polaris: '/catalog/#stone-polaris',             // CQ-04
  prestige: '/catalog/#stone-prestige',           // CQ-05
  summit: '/catalog/#stone-summit',               // CQ-06
  'surface-elite': '/catalog/#stone-surface-elite', // CQ-07
  tuscan: '/catalog/#stone-tuscan',               // CQ-08
};
const FALLBACK = '/catalog/';

function target(rawUrl, slugParam) {
  const url = new URL(rawUrl || '/', 'https://columbiaquartz.com');
  const fromPath = url.pathname.replace(/^\/(api\/)?qr\/?/i, '');
  const slug = String(slugParam ?? fromPath).split('/').filter(Boolean)[0]?.toLowerCase() || '';
  const dest = Object.hasOwn(STONES, slug) ? STONES[slug] : FALLBACK;
  url.searchParams.delete('slug');                     // our own rewrite param
  const qs = url.searchParams.toString();
  const [path, hash] = dest.split('#');
  return `${path}${qs ? `?${qs}` : ''}${hash ? `#${hash}` : ''}`;
}

module.exports = (req, res) => {
  res.statusCode = 302;
  res.setHeader('Location', target(req.url, req.query && req.query.slug));
  res.setHeader('Cache-Control', 'no-store');
  res.end();
};
module.exports.target = target;
module.exports.STONES = STONES;
