"""Run python3 build.py after editing _products/*.json. Only trusted local HTML in copy."""
import json, re, sys
from html import escape
from pathlib import Path
from catalog import read

root = Path(__file__).resolve().parent
base = 'https://tsan2711.github.io/whispering-bard/'
VER = 78
support = json.loads((root / '_site.json').read_text())['support']  # {"name": "Ko-fi", "url": "https://ko-fi.com/..."}; empty url hides every tip link
if support['url'] and not re.fullmatch(r'https://(ko-fi\.com|(www\.)?buymeacoffee\.com|(www\.)?patreon\.com|(www\.)?paypal\.(com|me)|github\.com/sponsors)/[\w./@?=&-]+', support['url']): raise SystemExit('Unknown tip page in _site.json')
products, order, games = read()
spirits = [k for k in order if products[k].get('kind') == 'character']
tools = [k for k in order if k not in spirits]
checking = '--check' in sys.argv
urls = []


def emit(path, text):
    if path.exists() and path.read_text() == text: return
    if checking: raise SystemExit('Rebuild ' + path.name)
    path.parent.mkdir(exist_ok=True)
    path.write_text(text)


def cost(p):
    return p['price'] + (' JPY' if p['price'].startswith('¥') else ' USD')


def offer(p, href, detail=False):
    if p['status'] == 'live':
        shop = 'BOOTH' if 'booth.pm' in p['store'] else 'Unity Asset Store'
        more = '' if detail else f'<a class="more" href="{href}">See details</a>'
        return f'<a class="cta" href="{p["store"]}">{shop} ↗</a><b class="price">{cost(p)}</b>{more}'
    label = f'<span class="price"><b>{cost(p)}</b> Coming soon</span>'
    if not detail: return f'<a class="cta" href="{href}">{p.get("cta", "Meet " + p["name"])}</a>{label}'
    if p.get('kind') == 'character': return f'<a class="cta" href="#skills">Watch the skills</a>{label}'
    if p.get('gallery'): return f'<a class="cta" href="#skies">{p.get("galleryCTA", "Explore views")}</a>{label}'
    if p.get('themes'): return f'<a class="cta" href="#try">Try the themes</a>{label}'
    return f'<a class="cta" href="#features">See features</a>{label}'


def clouds(back, front):
    """Puffy cloud bank between two skies."""
    def bank(seed, low):
        x, d, n = -40, 'M-40 140', seed
        while x < 1500:
            n = (n * 73 + 41) % 997
            w = 90 + n % 120
            h = w * (.40 + (n % 7) / 40)
            d += f' L{x} {low} C{x + w * .02:.0f} {low - h:.0f} {x + w * .98:.0f} {low - h:.0f} {x + w} {low}'
            x += int(w * .78)
        return d + f' L{x + 200} 140Z'
    return f'<svg class="clouds" viewBox="0 0 1440 130" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path fill="{back}" d="{bank(7, 78)}"/><path fill="{front}" d="{bank(311, 112)}"/></svg>'


def dial(prefix, current):
    """Three spirits joined by one constellation line. Plain links, turned into a switch on the home page."""
    items = ''.join(f'<a href="{prefix}{k}/" data-scene="{k}"{" aria-current=" + chr(34) + "true" + chr(34) if k == current else ""}><img width="104" height="104" src="{prefix}{products[k]["thumbnail"]}" alt=""><span>{products[k]["name"].split()[0]}</span></a>' for k in spirits)
    return f'<nav class="dial" aria-label="Spirits"><svg viewBox="0 0 400 110" preserveAspectRatio="none" aria-hidden="true"><path d="M66 62L200 30L334 62"/></svg>{items}</nav>'


def scene(k, prefix, on, body):
    p = products[k]
    eager = 'eager' if on else 'lazy'
    return f'''<article class="scene" id="scene-{k}" style="--accent:{p['accent']}"{'' if on else ' hidden'}>
<div class="film"><img loading="{eager}" width="1920" height="1080" src="{prefix}{p['preview']}" alt="{p['name']} in Unity"><video muted loop playsinline preload="none" src="{prefix}{p['hero']}" aria-hidden="true" tabindex="-1"></video></div>
<div class="words">{body}</div></article>'''


def gallery(p, detail=False):
    g = p['gallery']
    prefix = '../' if detail else ''
    def src(i): return prefix + (g['files'][i] if 'files' in g else f"{g['folder']}/{i:02}.webp")
    places = ''
    if detail and g.get('scenes'):
        places = '<div class="locations" role="group" aria-label="Scene">' + ''.join(f'<button data-folder="{prefix}{f}" aria-pressed="{str(n == g["scene"]).lower()}">{n}</button>' for n, f in {g['scene']: g['folder'], **g['scenes']}.items()) + '</div>'
    buttons = ''.join(f'<button data-src="{src(i)}" aria-pressed="{str(i == 0).lower()}">{g["names"][i]}</button>' for i in (range(len(g['names'])) if detail else g['picks']))
    shot = f'<img width="1280" height="720" loading="lazy" src="{src(0)}" alt="{g["scene"]} in {g["names"][0]}">'
    if detail and len(g['names']) > 1:
        shot = f'''<div class="proof"><div class="exposure">{shot}<input id="divider" type="range" min="0" max="100" value="50" aria-label="Comparison divider" hidden></div>
<div class="compare-bar" data-alternate="{g['picks'][1] if len(g['picks']) > 1 else 1}" hidden><button type="button" aria-pressed="false">Compare</button><span aria-live="polite"></span></div></div>'''
    return f'<div class="gallery" data-scene="{g["scene"]}">{shot}{places}<div class="presets" role="group" aria-label="Choose a view" hidden>{buttons}</div><span aria-live="polite" class="caption">{g["scene"]} · {g["names"][0]}</span></div>'


def themes(p, prefix):
    shots = ''.join(f'<img data-slot="{i}" width="460" height="834" loading="lazy" src="{prefix}{p.get("themeFolder", "media")}/{t.lower()}.webp" alt="{p["name"]} in {t}">' for i, t in enumerate(p['themes']))
    keys = ''.join(f'<button aria-pressed="{str(i == 0).lower()}">{t}</button>' for i, t in enumerate(p['themes']))
    return f'<div class="stage">{shots}</div><div class="controls" role="group" aria-label="Change theme" hidden>{keys}</div>'


def shelf(k):
    p = products[k]
    if p.get('showcase') == 'video': art = f'<video playsinline controls preload="none" data-poster="{p.get("thumbnail", p["preview"])}" src="{p["trailer"]}" aria-label="{p["name"]} preview"></video>'
    elif p.get('themes'): art = themes(p, '')
    elif p.get('gallery'): art = gallery(p)
    else: art = f'<a href="{k}/"><img loading="lazy" src="{p.get("thumbnail", p["preview"])}" alt="{p["name"]} preview"></a>'
    return f'''<article class="product {p.get("layout", "paired")}" id="{k}" style="--accent:{p.get("accent", "#5a3fc0")}"><div class="demo">{art}</div>
<div class="copy"><p class="kind">{p.get("act", p["category"])}</p><h3><a href="{k}/">{p["name"]}</a></h3><p>{p["description"]}</p><div class="actions">{offer(p, k + "/")}</div></div></article>'''


def section(key, title, body, klass='', after=''):
    return f'<section id="{key}" class="{klass}"><div class="wrap"><h2>{title}</h2>{body}</div>{after}</section>'


def write(path, title, p, body, last):
    url = base + path
    urls.append(url)
    prefix = '../' if path else './'
    home = '../' if path else ''
    about = 'Anime characters, skies and UI for Unity, and small games, by Whispering Bard.'
    desc = escape(p['description'] if path else about)
    schema = {'@context': 'https://schema.org', '@type': 'Product' if path else 'WebSite', 'name': p['name'] if path else 'Whispering Bard', 'url': url, 'image': base + p['share'], 'description': p['description'] if path else about}
    if not path and games:
        schema['hasPart'] = [{'@type': 'VideoGame', 'name': g['name'], 'description': g['description'], 'image': base + g['cover'], **({'url': g['url']} if g['status'] == 'live' else {})} for g in games]
    if path and p['status'] == 'live':
        schema['offers'] = {'@type': 'Offer', 'priceCurrency': 'JPY' if p['price'].startswith('¥') else 'USD', 'price': p['price'][1:], 'url': p['store']}
    data = json.dumps(schema).replace('<', r'\u003c')
    nav = ''.join(f'<a href="{home}#{a}">{b}</a>' for a, b, on in (('spirits', 'Spirits', spirits), ('assets', 'Tools', tools), ('games', 'Games', games)) if on)
    donate = f'<a class="tip" href="{home}#support">Donate</a>' if support['url'] and spirits else ''
    guides = ''.join(f'<li><b>{products[k]["name"]}</b>' + ''.join(f'<a href="{prefix}{k}/#{a}">{b}</a>' for a, b in (('guide', 'Setup'), ('compatibility', 'Compatibility'), ('faq', 'FAQ')) if products[k].get(a)) + '</li>' for k in order if any(products[k].get(a) for a in ('guide', 'compatibility', 'faq')))
    sky = f' data-sky="{path.split("-")[0]}"' if p.get('kind') == 'character' else ''
    made = p.get('made') or 'UI Look icons, avatars and background scenery were generated with AI. AI coding assistants helped create the Unity assets, demos and documentation. Star Wing was also made with the help of AI.'
    if not path: made = 'The spirits started from AI-generated concept images, and their code and models were produced with AI assistants; each page says how. UI Look icons, avatars and background scenery were generated with AI. AI coding assistants helped create the other assets, demos and documentation, including Star Wing.'
    emit(root / path / 'index.html', f'''<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#1c1450">
<title>{title}</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="{base}{p['share']}">
<meta property="og:url" content="{url}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">{data}</script>
<link rel="icon" href="{prefix}media/mark.svg">
<link rel="preload" href="{prefix}media/fonts/lilita-one.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{prefix}site.css?v={VER}">
<script defer src="{prefix}site.js?v={VER}"></script>{"" if path or not spirits else f'<script type="module" src="climb.js?v={VER}"></script>'}
</head><body{sky}>
<a href="#content" class="skip">Skip to content</a>
<header class="top"><a class="brand" href="{prefix}"><img width="40" height="32" src="{prefix}media/mark.svg" alt="">Whispering Bard</a><nav aria-label="Site">{nav}<a href="#contact">Help</a>{donate}</nav></header>
<main id="content">{body}</main>
<div class="night{"" if path or not spirits else " over"}">{last}
<section id="contact"><div class="wrap"><h2>Need a hand?</h2><div class="help"><p>Use the support address on the Whispering Bard publisher profile in the Unity Asset Store. Please include your Unity version, the render pipeline and the first error in the Console. For Star Wing, send a message through its BOOTH page.</p><ul>{guides}</ul></div></div></section>
<footer><div class="wrap"><p>{made} All videos and screenshots of the spirits are captured in Unity.</p><p>Unity is a trademark of Unity Technologies. Whispering Bard and its products are not affiliated with Unity Technologies or VRChat Inc. This site has no forms, cookies or trackers.</p></div></footer></div>
</body></html>
''')


def rows(p):
    out = ''
    for heading, copy, *art in p.get('features', []):
        pic = f'<img loading="lazy" width="1400" height="787" src="../{art[0]}" alt="{art[1]}">' if art else ''
        out += f'<div class="row{"" if art else " plain"}">{pic}<div><h3>{heading}</h3><p>{copy}</p></div></div>'
    return out or f'<p>{p["description"]}</p>'


def facts(p):
    """Compatibility, setup and questions, shared by every product page."""
    out = ''
    if p.get('compatibility'):
        table = '<dl>' + ''.join(f'<div><dt>{a}</dt><dd>{b}</dd></div>' for a, b in p['compatibility']) + '</dl>'
        notes = '<ul class="notes">' + ''.join(f'<li>{n}</li>' for n in p['notes']) + '</ul>' if p.get('notes') else ''
        out += section('compatibility', 'Before you buy', (f'<p>{p["limits"]}</p>' if p.get('limits') else '') + f'<div class="{"split" if notes else ""}">{table}{notes}</div>', 'dawn')
    if p.get('guide'):
        out += section('guide', 'First five minutes', '<ol class="steps">' + ''.join(f'<li><span>{s}</span></li>' for s in p['guide']) + f'</ol><div class="manual">{p.get("manual", "")}</div>', 'dusk')
    if p.get('faq'):
        out += section('faq', 'Common questions', ''.join(f'<details><summary>{q}</summary><p>{a}</p></details>' for q, a in p['faq']), 'dusk tight')
    return out


def character(k):
    p = products[k]
    words = f'<h1>{p["name"]}</h1><p class="lead">{p["detail"]}</p><div class="actions">{offer(p, "", True)}</div><p class="fit">{p["fit"]}</p>'
    first = p['skills'][0]
    keys = ''.join(f'<li><a href="../{f}" data-still="../{s}"{" aria-current=" + chr(34) + "true" + chr(34) if i == 0 else ""}><img loading="lazy" width="1280" height="720" src="../{s}" alt=""><span><b>{n}</b> <i>{t:g} s</i><br>{d}</span></a></li>' for i, (f, s, n, t, d) in enumerate(p['skills']))
    body = f'<div class="select solo">{scene(k, "../", True, words)}{dial("../", k)}<button class="motion" hidden>Pause video</button>{clouds("var(--cloud)", "var(--dawn)")}</div>'
    body += section('skills', 'Four skills', f'<div class="player"><video id="skill" controls muted playsinline preload="none" poster="../{first[1]}" src="../{first[0]}" aria-label="{p["name"]} skill"></video><ol>{keys}</ol></div>', 'dawn')
    film, still, text = p['moves']
    body += section('moves', 'Ready between the skills', f'<div class="pair"><video controls muted loop playsinline preload="none" data-poster="../{still}" src="../{film}" aria-label="{p["name"]} animation clips"></video><div><p>{text}</p><pre><code>{escape(p["code"])}</code></pre><p>Each skill plays where the character stands, in the direction it faces. Your Animator, lighting values and camera come back when it ends.</p></div></div><dl class="numbers">' + ''.join(f'<div><dd>{a}</dd><dt>{b}</dt></div>' for a, b in p['numbers']) + '</dl>', 'dusk')
    return body + facts(p)


def tool(k):
    p = products[k]
    film = f'<video id="trailer" controls playsinline preload="none" poster="../{p.get("poster", p["preview"])}" src="../{p["trailer"]}" aria-label="{p["name"]} demo"></video>' if p.get('trailer') else f'<img src="../{p["preview"]}" alt="{p["name"]} preview">'
    body = f'<section class="intro" style="--accent:{p.get("accent", "#5a3fc0")}"><div class="wrap"><div><p class="kind">{p["category"]}</p><h1>{p["name"]}</h1><p class="lead">{p.get("detail", p["description"])}</p><div class="actions">{offer(p, "", True)}</div><p class="fit">{p.get("fit", "")}</p></div>{film}</div></section>'
    if p.get('gallery'): body += section('skies', p.get('galleryTitle', 'Explore the collection'), gallery(p, True), 'dusk')
    if p.get('themes'): body += section('try', 'One screen, three themes', f'<div class="demo">{themes(p, "../")}</div>', 'dusk')
    return body + section('features', 'What it does', rows(p), 'dusk') + facts(p)


def goodnight(prefix):
    if 'moon-spirit' not in spirits: return ''
    return f'<div class="sleep"><img loading="lazy" width="1920" height="1080" src="{prefix}media/moon-spirit/sleep.webp" alt="Moon Spirit asleep in a crescent moon while small wisps keep watch"></div>'


for k in order:
    p = products[k]
    more = ''.join(f'<a href="../{o}/"><img loading="lazy" width="1280" height="720" src="../{products[o]["preview"]}" alt=""><b>{products[o]["name"]}</b></a>' for o in p.get('related', []) if o in products)
    more = section('more', 'More from the same sky', f'<div class="more-grid">{more}</div>', 'dusk') if more else ''
    write(k + '/', f'{p["name"]} | {p["category"]} | Whispering Bard', p, (character if k in spirits else tool)(k) + more, goodnight('../'))

home = ''
if spirits:
    def stop(n, key, k, words, klass=''):
        p = products[k]
        still = 'media/moon-spirit/sleep.webp' if klass == ' wish' else p['preview']
        video = '' if klass else f'<video muted loop playsinline preload="none" src="{p["hero"]}" aria-hidden="true" tabindex="-1"></video>'
        return f'<section class="stop{klass}" id="{key}" data-stop="{n}" data-mood="{k.split("-")[0]}"><div class="view"><div class="film"><img loading="{"eager" if n == 0 else "lazy"}" width="1920" height="1080" src="{still}" alt="">{video}</div><div class="words">{words}</div></div></section>'
    faces = ''.join(f'<a href="#{"spirits" if i == 0 else k.split("-")[0]}" data-to="{i + 1}"><img width="104" height="104" src="{products[k]["thumbnail"]}" alt=""><span>{products[k]["name"].split()[0]}</span></a>' for i, k in enumerate(spirits))
    skills = lambda k: '<ul class="four">' + ''.join(f'<li><a href="{k}/#skills"><img loading="lazy" width="1280" height="720" src="{s}" alt=""><span>{n}</span></a></li>' for f, s, n, *_ in products[k]['skills']) + '</ul>'
    home += stop(0, 'dawn', spirits[0], '<h1>Three little spirits for your Unity game</h1><p class="lead">Anime characters who live above the clouds, each with four big skills and a full set of moves.</p><div class="actions"><a class="cta" href="#spirits">Meet them</a></div><p class="hint" aria-hidden="true">Drag the wings. Tap the houses. Everything here moves.</p>', ' first')
    home += ''.join(stop(i + 1, 'spirits' if i == 0 else k.split('-')[0], k, f'<h2>{products[k]["name"]}</h2><p class="lead">{products[k]["description"]}</p><div class="actions">{offer(products[k], k + "/")}</div>{skills(k)}') for i, k in enumerate(spirits))
    home = f'<div class="world" id="world" aria-hidden="true"></div><div class="journey">{home}<nav class="climb" aria-label="Spirits">{faces}</nav><button class="motion" hidden>Pause motion</button></div><div class="ground">{clouds("#a99cf0", "var(--dawn)")}'
    p = products[spirits[0]]
    pair = 'media/sun-spirit/pair.webp'
    home += section('inside', 'Every spirit arrives ready to play', f'<div class="pair"><img loading="lazy" width="1920" height="1080" src="{pair}" alt="Sun Spirit and the living shadow side by side"><div><p>Drop the prefab into your scene, point your controller at it, and start a skill with one line of C#. Each spirit brings 28 animation clips, and the hair and clothes move with your own clips too.</p><pre><code>{escape(p["code"])}</code></pre><p>Made for Unity 6.3 LTS or newer with URP.</p></div></div>', 'dawn')
if tools:
    home += section('assets', 'Skies, screens and wings', ''.join(shelf(k) for k in tools), 'dusk', clouds('#a596ea', '#8371d8') if games else '')
if games:
    cards = ''
    for g in games:
        act = f'<a class="cta" href="{g["url"]}">Play on itch.io ↗</a>' if g['status'] == 'live' else '<span class="price">Coming soon</span>'
        art = g.get('thumbnail', g['cover'])
        show = f'<video controls playsinline preload="none" data-poster="{art}" src="{g["trailer"]}" aria-label="{g["name"]} gameplay"></video>' if g.get('trailer') else f'<img loading="lazy" src="{art}" alt="{g["name"]}">'
        cards += f'<article class="game">{show}<div><h3>{g["name"]}</h3><p>{g["description"]}</p><div class="actions">{act}</div></div></article>'
    home += section('games', 'Games to play tonight', f'<div class="games">{cards}</div>', 'late')
if spirits:
    tip = f'<p class="lead">Tap anywhere in the sky and a star goes up. If the spirits made you smile, a tip helps the next one get made.</p><div class="actions"><a class="cta" href="{support["url"]}">Leave a tip on {support["name"]} ↗</a></div>' if support['url'] else '<p class="lead">Tap anywhere in the sky and a star goes up.</p>'
    home += '</div>' + stop(4, 'support', spirits[-1], f'<h2>Send up a star</h2>{tip}', ' wish')
write('', 'Whispering Bard | Anime characters, skies and UI for Unity', products[order[0]] if order else {'share': 'media/share.jpg'}, home, '')

for stale in (root / f.stem / 'index.html' for f in (root / '_products').glob('*.json') if (root / f.stem / 'index.html').is_file()):
    if stale.parent.name not in products and base + stale.parent.name + '/' in stale.read_text():
        emit(stale, '<!doctype html><meta name="robots" content="noindex"><a href="../">Whispering Bard</a>')
emit(root / 'sitemap.xml', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'<url><loc>{u}</loc></url>\n' for u in urls) + '</urlset>\n')
