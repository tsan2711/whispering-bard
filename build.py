"""Run python3 build.py after editing _products/*.json. Only trusted local HTML in copy."""
import json
from html import escape
from pathlib import Path

root = Path(__file__).resolve().parent
base = 'https://tsan2711.github.io/whispering-bard/'
products = {f.stem: json.loads(f.read_text()) for f in sorted((root / '_products').glob('*.json'))}
games = [json.loads(f.read_text()) for f in sorted((root / '_games').glob('*.json'))]
order = sorted(products, key=lambda k: (products[k]['status'] != 'live', k != 'ui-look'))
urls = []


def offer(p, prefix, detail=False):
    live = {'coming-soon': False, 'live': True}[p['status']]
    if live:
        more = '' if detail else f'<a href="{prefix}">Product details</a>'
        return f'<a class="cta" href="{p["store"]}">Unity Asset Store ↗</a> <b>{p["price"]} USD</b>{more}'
    label = f'<b>Coming soon · {p["price"]} USD</b>'
    if detail:
        target = '#try' if p.get('themes') and p.get('trailer') else '#features'
        text = 'Try the themes' if target == '#try' else 'See features'
        if p.get('gallery'):
            target, text = '#skies', 'Explore all skies'
        return f'<a class="cta" href="{target}">{text} ↓</a> ' + label
    return f'<a class="cta" aria-label="View {p['name']} details" href="{prefix}">View details →</a> {label}'


def gallery(p, detail=False):
    g = p['gallery']
    prefix = '../' if detail else ''
    indices = range(len(g['names'])) if detail else g['picks']
    def src(i):
        return f"{prefix}{g['folder']}/{i:02}.webp"
    buttons = ''.join(f'<button data-src="{src(i)}" aria-pressed="{str(i==0).lower()}">{g["names"][i]}</button>' for i in indices)
    return f"""<div class="gallery" data-scene="{g['scene']}">
    <img width="1280" height="720" loading="lazy" src="{src(0)}" alt="{g['scene']} in {g['names'][0]}">
    <div class="presets" role="group" aria-label="Choose a sky" hidden>{buttons}</div>
    <span aria-live="polite" class="caption">{g['scene']} · {g['names'][0]}</span></div>"""


def game_section():
    if not games:
        return ''
    cards = ''.join(f"""<a class="game" href="{g['url']}">
    <img loading="lazy" width="630" height="500" src="{g['cover']}" alt="">
    <div><small>{g['genre']}</small><h3>{g['name']}</h3><p>{g['description']}</p>
    <span>Play on itch.io ↗</span></div></a>""" for g in games)
    return f'<section id="games"><h2 class="sr">Games by Whispering Bard</h2><div class="games">{cards}</div></section>'


def hero(slug, p, detail=False):
    prefix = '../' if detail else ''
    title = p['name']
    tag = p['category']
    if not detail and p.get('act'):
        tag = p['act']
    if p.get('themes'):
        images = buttons = ''
        for i, theme in enumerate(p['themes']):
            images += f'<img data-slot="{i}" src="{prefix}media/{theme.lower()}.webp" alt="Level complete in {theme}">'
            buttons += f'<button aria-pressed="{str(i == 0).lower()}">{theme}</button>'
        visual = f'''<div class="stage">{images}</div>
        <div class="controls" role="group" aria-label="Change theme" hidden>{buttons}
        <button class="motion" aria-label="Pause theme changes">Ⅱ</button></div>'''
    elif p.get('gallery'):
        visual = gallery(p)
    else:
        visual = f'<img src="{prefix}{p["preview"]}" alt="{p["name"]} preview">'
    if detail and p.get('trailer'):
        demo = ''
        if p.get('gallery'):
            demo = f'<section id="skies"><h2>One lake, {len(p["gallery"]["names"])} skies</h2>{gallery(p, True)}</section>'
        if p.get('themes'):
            demo = f'<section id="try"><h2>One screen, three themes</h2><div class="demo">{visual}</div></section>'
        return f'''<section class="trailer">
        <div><small>{tag}</small><h1>{p["name"]}</h1>
        <p>{p.get("detail", p["description"])}</p>
        <div class="actions">{offer(p, slug + "/", True)}</div></div>
        <video id="trailer" controls playsinline preload="none" poster="../{p["share"]}" src="../{p["trailer"]}" aria-label="{p["name"]} silent demo"></video>
        </section><nav class="jump" aria-label="Product sections"><a href="#features">Features</a><a href="#compatibility">Compatibility</a><a href="#guide">Setup</a><a href="#faq">FAQ</a></nav>{demo}'''
    if not detail:
        if p.get('gallery'):
            visual = visual.replace('<img ', f'<a href="{slug}/" aria-label="View {title}"><img ', 1).replace('<div class="presets"', '</a><div class="presets"', 1)
        elif not p.get("themes"):
            visual = f'<a href="{slug}/">{visual}</a>'
        return f"""<article class="product" id="{slug}">
        <div class="demo">{visual}</div>
        <div class="copy"><small>{tag}</small>
        <h2><a href="{slug}/">{title}</a></h2>
        <p>{p['description']}</p></div>
        <div class="actions">{offer(p,slug + '/')}</div></article>"""
    return f'''<section class="hero">
    <article><small>{tag}</small>
    <h1>{title}</h1><p>{p["description"]}</p>
    <div class="actions">{offer(p, slug + "/", detail)}</div>
    <div class="fit">{p.get('fit','')}</div></article>
    <div class="demo">{visual}</div></section>'''


def write(path, title, p, body):
    url = base + path
    urls.append(url)
    prefix = '../' if path else './'
    folder = root / path
    folder.mkdir(exist_ok=True)
    desc = escape(p['description'] if path else 'Explore Unity assets from Whispering Bard. Compare UI Look themes and preview Bard Sky presets.')
    home = '../' if path else ''
    links = f'<a id="products-tab" href="{home}#assets">Products</a>'
    if games:
        links += f'<a id="games-tab" href="{home}#games">Games</a>'
    guides = ' · '.join(f'<a href="{prefix}{k}/#guide">{products[k]["name"]} setup</a>' for k in order)
    motion = '' if (p.get('themes') if path else any(item.get("themes") for item in products.values())) else '<button class="motion solo" aria-label="Pause animation">Ⅱ</button>'
    (folder / 'index.html').write_text(f'''<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="{base}{p["share"]}">
<meta property="og:url" content="{url}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{prefix}media/mark.svg">
<link rel="stylesheet" href="{prefix}site.css?v=54">
<script defer src="{prefix}ink.js?v=54"></script>
<script defer src="{prefix}themes.js?v=54"></script>
</head><body>
<header><a class="brand" href="{prefix}"><img width="42" height="42" src="{prefix}media/mark.svg" alt="">Whispering Bard</a>
<nav class="tabs" aria-label="Browse">{links}</nav><nav class="tools"><button class="music" hidden aria-label="Play notes when changing themes" aria-pressed="false" title="Theme sounds"><svg width="26" height="20" viewBox="0 0 26 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 8v4m5-9v14M12 6v8m5-12v16m5-11v6"/></svg><span>Sound off</span></button><a href="#contact">Support</a>{motion}</nav></header>
<main>{body}
<section id="contact"><h2>Contact and support</h2>
<p>Use the customer support email on the Whispering Bard publisher profile in the Unity Asset Store. Please include your Unity version, the render pipeline and the first error in the Console.</p>
{guides}</section></main>
<footer>UI Look icons, avatars and background scenery were generated with AI. The paper landscape illustrations on this site were also generated with AI.<br>
Unity is a trademark of Unity Technologies. Whispering Bard and its products are not affiliated with Unity Technologies.</footer>
</body></html>
''')


catalog = ''
for slug in order:
    p = products[slug]
    catalog += hero(slug, p)
    body = hero(slug, p, True) + '<section id="features"><h2>Inside ' + p['name'] + '</h2>'
    for heading, copy, *art in p['features']:
        image = f'<img loading="lazy" width="1400" height="787" src="../{art[0]}" alt="{art[1]}">' if art else ''
        body += f'<div class="row">{image}<div><h3>{heading}</h3><p>{copy}</p></div></div>'
    body += f'</section><section id="compatibility"><h2>Compatibility</h2><p>{p.get("limits","")}</p><dl>'
    for key, value in p['compatibility']:
        body += f'<dt>{key}</dt><dd>{value}</dd>'
    body += '</dl></section><section id="guide"><h2>First five minutes</h2><ol>'
    body += ''.join(f'<li>{step}</li>' for step in p['guide'])
    body += f'</ol>{p["manual"]}</section><section id="faq"><h2>Common questions</h2>'
    for q, a in p['faq']:
        body += f'<details><summary>{q}</summary><p>{a}</p></details>'
    body += '<div class="actions">' + offer(p, slug + "/", True) + '</div>'
    write(slug + '/', f'{p["name"]} | {p["category"]} | Whispering Bard', p, body + '</section>')

featured = products[order[0]]
write('', 'Whispering Bard | Unity assets for game developers', featured,
      '<div id="assets"><h1 class="sr">Unity assets by Whispering Bard</h1>' + catalog + '</div>' + game_section())
(root / 'sitemap.xml').write_text('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
                                  ''.join(f'<url><loc>{url}</loc></url>\n' for url in urls) + '</urlset>\n')
