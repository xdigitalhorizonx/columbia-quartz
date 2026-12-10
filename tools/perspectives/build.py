# Build the Perspectives journal (the blog) from tools/perspectives/posts/*.md.
# usage: python tools/perspectives/build.py
#   writes perspectives/index.html and perspectives/<slug>/index.html
#   images: export them first with tools/perspectives/export_images.py
# Post files: a --- front-matter block (title, slug, date YYYY-MM-DD, category, excerpt, image, alt,
# stones = catalog slugs), then a small Markdown body: ## headings, paragraphs, - lists, **bold**, [links](url).
# Newest date first; the newest post is the featured one on the index.
import datetime, html, json, math, os, re

ROOT = os.path.normpath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(os.path.dirname(__file__), 'posts')
SITE = 'https://columbiaquartz.com'
STONES = {  # slug -> (name, number), as in assets/js/catalog.js
    'lx': ('LX', '01'), 'heritage': ('Heritage', '02'), 'surface-elite': ('Surface Elite', '03'), 'polaris': ('Polaris', '04'),
    'prestige': ('Prestige', '05'), 'summit': ('Summit', '06'), 'metropolitan': ('Metropolitan', '07'), 'tuscan': ('Tuscan', '08'),
}
esc = lambda s: html.escape(s, quote=True)


def inline(s):
    s = esc(s)
    s = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', s)
    return re.sub(r'\[(.+?)\]\((.+?)\)', r'<a href="\2">\1</a>', s)


def markdown(md):
    out, para, items = [], [], []
    def flush():
        if para: out.append(f'<p>{inline(" ".join(para))}</p>'); para.clear()
        if items: out.append('<ul>' + ''.join(f'<li>{inline(i)}</li>' for i in items) + '</ul>'); items.clear()
    for line in md.splitlines():
        t = line.strip()
        if not t: flush()
        elif t.startswith('## '):
            flush(); h = t[3:]
            out.append(f'<h2 id="{re.sub(r"[^a-z0-9]+", "-", h.lower()).strip("-")}">{inline(h)}</h2>')
        elif t.startswith('- '):
            if para: flush()
            items.append(t[2:])
        else:
            if items: flush()
            para.append(t)
    flush()
    return '\n'.join(out)


def load():
    posts = []
    for f in sorted(os.listdir(SRC)):
        if not f.endswith('.md'): continue
        raw = open(os.path.join(SRC, f), encoding='utf-8').read()
        _, fm, body = raw.split('---', 2)
        p = dict(line.split(': ', 1) for line in fm.strip().splitlines())
        p['stones'] = [s.strip() for s in p.get('stones', '').split(',') if s.strip()]
        for s in p['stones']: assert s in STONES, f'{f}: unknown stone {s}'
        p['date'] = datetime.date.fromisoformat(p['date'])
        p['html'] = markdown(body)
        p['minutes'] = max(1, math.ceil(len(re.findall(r'\w+', body)) / 230))
        posts.append(p)
    return sorted(posts, key=lambda p: p['date'], reverse=True)


def img(p, cls='', sizes='100vw', eager=False):
    b = f'/assets/img/perspectives/{p["image"]}'
    load_attr = 'fetchpriority="high"' if eager else 'loading="lazy" decoding="async"'
    return (f'<img{f" class={chr(34)}{cls}{chr(34)}" if cls else ""} src="{b}-1800.webp" srcset="{b}-960.webp 960w, {b}-1800.webp 1800w" '
            f'sizes="{sizes}" alt="{esc(p["alt"])}" width="1800" height="1013" {load_attr}>')


def nice(d): return f'{d:%B} {d.day}, {d.year}'


def head(title, desc, url, image, kind='website', extra=''):
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{SITE}{url}">
<meta property="og:type" content="{kind}">
<meta property="og:site_name" content="Columbia Quartz">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{SITE}{url}">
<meta property="og:image" content="{SITE}/assets/img/perspectives/{image}-og.jpg">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0c0b09">
<link rel="icon" type="image/png" href="/assets/img/icon-96.png">
<link rel="preload" as="font" type="font/woff2" crossorigin href="/assets/fonts/cormorant-garamond-latin-400-600.woff2">
<link rel="stylesheet" href="/assets/fonts/fonts.css">
<link rel="stylesheet" href="/assets/vendor/lenis.css">
<link rel="stylesheet" href="/assets/css/home.css?v=11">
<link rel="stylesheet" href="/assets/css/perspectives.css?v=1">{extra}
<script>
  /* Before first paint: hidden starting states exist only when motion is welcome. */
  (function (d) {{
    d.classList.add('js');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) d.classList.add('motion');
  }})(document.documentElement);
</script>
</head>'''


HEADER = '''<header class="site-head" data-head>
  <a class="brand" href="/" aria-label="Columbia Quartz, home">
    <img class="brand-logo brand-logo--light" src="/assets/img/logo-394.webp" alt="" width="197" height="147">
    <img class="brand-logo brand-logo--ink" src="/assets/img/logo-ink-394.webp" alt="" width="197" height="147">
  </a>
  <nav class="site-nav" id="site-nav" aria-label="Primary">
    <a href="/catalog/">Catalog</a>
    <a href="/inspirations/">Inspirations</a>
    <a href="/perspectives/" aria-current="page">Perspectives</a>
    <a href="/#about">About Us</a>
    <a href="/contact/">Contact</a>
    <a class="site-nav-cta" href="tel:+19712841027">Call (971) 284-1027</a>
  </nav>
  <a class="btn btn--line site-cta" href="tel:+19712841027" aria-label="Call Columbia Quartz at (971) 284-1027" data-magnetic><span><svg class="site-cta-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>(971) 284-1027</span></a>
  <button class="menu-btn" type="button" aria-expanded="false" aria-controls="site-nav" data-menu>
    <span class="menu-btn-label">Menu</span><span class="menu-btn-bars" aria-hidden="true"><i></i><i></i></span>
  </button>
</header>'''

FOOTER = '''<!-- ============ FOOTER ============ -->
<footer class="site-foot" id="contact" data-tone="ink">
  <div class="wrap">
    <div class="foot-grid">
      <div class="foot-brand">
        <img src="/assets/img/logo-394.webp" alt="Columbia Quartz" width="160" height="119" loading="lazy">
        <p>Premium engineered quartz surfaces for kitchens, baths, and the rooms in between.</p>
      </div>
      <div class="foot-col">
        <h4>Explore</h4>
        <a href="/catalog/">Catalog</a>
        <a href="/inspirations/">Inspirations</a>
        <a href="/perspectives/">Perspectives</a>
        <a href="/perspectives/living-with-quartz/">Care &amp; Maintenance</a>
      </div>
      <div class="foot-col">
        <h4>Company</h4>
        <a href="/#about">About Us</a>
        <a href="#">Sustainability</a>
        <a href="/#showroom">Find a Showroom</a>
        <a href="/contact/">Contact</a>
      </div>
      <div class="foot-col foot-news">
        <h4>Stay Inspired</h4>
        <p>New collections, design ideas, and showroom events, a few times a year.</p>
        <div class="news-row">
          <input type="email" placeholder="Email address" aria-label="Email address">
          <button type="button">Join</button>
        </div>
      </div>
    </div>
    <div class="foot-bottom">
      <span>&copy; 2026 Columbia Quartz. All rights reserved.</span>
      <div class="foot-social">
        <a href="#">Instagram</a>
        <a href="#">Pinterest</a>
        <a href="#">Houzz</a>
        <a href="#">LinkedIn</a>
      </div>
    </div>
  </div>
</footer>

<script src="/assets/vendor/lenis.min.js" defer></script>
<script src="/assets/js/page.js?v=1" defer></script>
</body>
</html>
'''


def shell(top, main):
    return f'''{top}
<body class="persp">

<a class="skip" href="#main">Skip to content</a>
<div class="progress" aria-hidden="true"><span></span></div>

{HEADER}

<main id="main">
{main}
</main>

{FOOTER}'''


def meta(p):
    return f'<span>{esc(p["category"])}</span><i aria-hidden="true"></i><time datetime="{p["date"]}">{nice(p["date"])}</time><i aria-hidden="true"></i><span>{p["minutes"]} min read</span>'


def card(p, d=0):
    return f'''      <article class="pv-card" data-reveal style="--d:{d:.2f}s">
        <a href="/perspectives/{p["slug"]}/">
          <div class="pv-card-media">{img(p, sizes="(max-width: 760px) 100vw, 45vw")}</div>
          <p class="pv-meta">{meta(p)}</p>
          <h3>{esc(p["title"])}</h3>
          <p class="pv-excerpt">{esc(p["excerpt"])}</p>
          <span class="pv-more">Read the story <svg viewBox="0 0 22 9" aria-hidden="true"><path d="M0 4.5h20M16 1l4 3.5-4 3.5"/></svg></span>
        </a>
      </article>'''


def index(posts):
    f, rest = posts[0], posts[1:]
    cats = sorted({p['category'] for p in posts})
    main = f'''
<section class="pv-hero" data-tone="ink">
  <div class="wrap">
    <p class="eyebrow eyebrow--gold rise" style="--d:.1s">Perspectives <span class="dot" aria-hidden="true"></span> The Columbia Quartz Journal</p>
    <h1 class="pv-title" data-words>Notes on stone, <em>space and living well.</em></h1>
    <p class="pv-lede rise" style="--d:.4s">Straight answers and design ideas for choosing, using and caring for quartz, from the people who make it.</p>
    <p class="pv-topics rise" style="--d:.55s">{''.join(f'<span>{esc(c)}</span>' for c in cats)}</p>
  </div>
</section>

<section class="pv-list" data-tone="ink">
  <div class="wrap">
    <article class="pv-feature" data-reveal>
      <a href="/perspectives/{f["slug"]}/">
        <div class="pv-feature-media">{img(f, sizes="(max-width: 900px) 100vw, 60vw", eager=True)}</div>
        <div class="pv-feature-text">
          <p class="pv-flag">Latest</p>
          <p class="pv-meta">{meta(f)}</p>
          <h2>{esc(f["title"])}</h2>
          <p class="pv-excerpt">{esc(f["excerpt"])}</p>
          <span class="pv-more">Read the story <svg viewBox="0 0 22 9" aria-hidden="true"><path d="M0 4.5h20M16 1l4 3.5-4 3.5"/></svg></span>
        </div>
      </a>
    </article>
    <div class="pv-grid">
{chr(10).join(card(p, i * .08) for i, p in enumerate(rest))}
    </div>
  </div>
</section>
'''
    ld = {'@context': 'https://schema.org', '@type': 'Blog', 'name': 'Perspectives — Columbia Quartz', 'url': f'{SITE}/perspectives/',
          'blogPost': [{'@type': 'BlogPosting', 'headline': p['title'], 'url': f'{SITE}/perspectives/{p["slug"]}/', 'datePublished': str(p['date'])} for p in posts]}
    top = head('Perspectives — Columbia Quartz', 'The Columbia Quartz journal: how quartz compares, where to use it, and how to care for it.',
               '/perspectives/', f['image'], extra=f'\n<script type="application/ld+json">{json.dumps(ld)}</script>')
    return shell(top, main)


def post(p, posts):
    others = [o for o in posts if o['slug'] != p['slug']][:2]
    stones = ''.join(f'''<a class="pv-stone" href="/catalog/#stone-{s}"><img src="/assets/img/catalog/{s}-thumb-640.webp" alt="" loading="lazy" width="640" height="800"><span><b>{STONES[s][0]}</b><small>No. {STONES[s][1]}</small></span></a>''' for s in p['stones'])
    main = f'''
<article class="pv-post">
  <header class="pv-post-head" data-tone="ink">
    <div class="wrap">
      <a class="pv-back rise" href="/perspectives/"><svg viewBox="0 0 22 9" aria-hidden="true"><path d="M22 4.5H2M6 1 2 4.5 6 8"/></svg> All perspectives</a>
      <p class="pv-meta rise" style="--d:.1s">{meta(p)}</p>
      <h1 class="pv-post-title" data-words>{esc(p["title"])}</h1>
      <p class="pv-lede rise" style="--d:.4s">{esc(p["excerpt"])}</p>
    </div>
    <figure class="wrap pv-post-figure rise" style="--d:.5s">{img(p, sizes="(max-width: 1300px) 100vw, 1300px", eager=True)}</figure>
  </header>
  <div class="pv-body-wrap" data-tone="paper">
    <div class="wrap pv-body-grid">
      <div class="pv-body">
{p["html"]}
      </div>
      <aside class="pv-aside" aria-label="Stones in this story">
        <p class="eyebrow">Stones in this story</p>
        <div class="pv-stones">{stones}</div>
        <a class="btn btn--line" href="/catalog/"><span>See all eight stones</span></a>
      </aside>
    </div>
  </div>
</article>

<section class="pv-next" data-tone="ink">
  <div class="wrap">
    <div class="sec-head"><div><p class="eyebrow eyebrow--gold" data-reveal>Keep reading</p><h2 class="sec-title" data-words>More <em>perspectives.</em></h2></div>
      <a class="link-line" href="/perspectives/" data-reveal>All perspectives <svg viewBox="0 0 22 9" aria-hidden="true"><path d="M0 4.5h20M16 1l4 3.5-4 3.5"/></svg></a></div>
    <div class="pv-grid">
{chr(10).join(card(o, i * .08) for i, o in enumerate(others))}
    </div>
  </div>
</section>
'''
    ld = {'@context': 'https://schema.org', '@type': 'BlogPosting', 'headline': p['title'], 'description': p['excerpt'],
          'datePublished': str(p['date']), 'dateModified': str(p['date']), 'image': f'{SITE}/assets/img/perspectives/{p["image"]}-og.jpg',
          'mainEntityOfPage': f'{SITE}/perspectives/{p["slug"]}/', 'articleSection': p['category'],
          'author': {'@type': 'Organization', 'name': 'Columbia Quartz', 'url': SITE},
          'publisher': {'@type': 'Organization', 'name': 'Columbia Quartz', 'logo': {'@type': 'ImageObject', 'url': f'{SITE}/assets/img/logo-394.webp'}}}
    top = head(f'{p["title"]} — Columbia Quartz', p['excerpt'], f'/perspectives/{p["slug"]}/', p['image'], 'article',
               extra=f'\n<meta property="article:published_time" content="{p["date"]}">\n<script type="application/ld+json">{json.dumps(ld)}</script>')
    return shell(top, main)


posts = load()
os.makedirs(os.path.join(ROOT, 'perspectives'), exist_ok=True)
open(os.path.join(ROOT, 'perspectives', 'index.html'), 'w', encoding='utf-8').write(index(posts))
for p in posts:
    d = os.path.join(ROOT, 'perspectives', p['slug']); os.makedirs(d, exist_ok=True)
    open(os.path.join(d, 'index.html'), 'w', encoding='utf-8').write(post(p, posts))
print(f'wrote perspectives/ index + {len(posts)} posts:', ', '.join(f'{p["slug"]} ({p["minutes"]} min)' for p in posts))
