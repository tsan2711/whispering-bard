"""Run python3 build.py after editing _products/*.json. Only trusted local HTML in copy."""
import json
from html import escape
from pathlib import Path

root = Path(__file__).resolve().parent
base = 'https://tsan2711.github.io/whispering-bard/'
import sys
from catalog import read
products,order,games = read()
urls = []
checking = '--check' in sys.argv

def emit(path, text):
    if path.exists() and path.read_text()==text: return
    if checking: raise SystemExit('Rebuild '+path.name)
    path.parent.mkdir(exist_ok=True)
    path.write_text(text)

def cost(p):
    return p['price']+(' JPY' if p['price'].startswith('¥') else ' USD')

def offer(p, prefix, detail=False):
    live = {'coming-soon': False, 'live': True}[p['status']]
    if live:
        more = '' if detail else f'<a href="{prefix}">Product details</a>'
        return f'<a class="cta" href="{p["store"]}">{"BOOTH" if "booth.pm" in p["store"] else "Unity Asset Store"} ↗</a> <b>{cost(p)}</b>{more}'
    label = f'<b><strong>{cost(p)}</strong> Coming soon</b>'
    if detail:
        target = '#try' if p.get('themes') and p.get('trailer') else '#features'
        text = 'Try the themes' if target == '#try' else 'See features'
        if p.get('gallery'):
            target, text = '#skies', p.get('galleryCTA','Explore views')
        return f'<a class="cta" href="{target}">{text} ↓</a> ' + label
    return f'<a class="cta" aria-label="View {p['name']} details" href="{prefix}">{p.get("cta","View details")} →</a> {label}'


def gallery(p, detail=False):
    g = p['gallery']
    prefix = '../' if detail else ''
    indices = range(len(g['names'])) if detail else g['picks']
    def src(i):
        if "files" in g:return prefix+g["files"][i]
        return f"{prefix}{g['folder']}/{i:02}.webp"
    scenes = ''
    if detail and g.get('scenes'):
        options={g['scene']:g['folder'],**g['scenes']}
        scenes='<div class="locations" role="group" aria-label="Scene">'+''.join(
            f'<button data-folder="{prefix}{folder}" aria-pressed="{str(name==g["scene"]).lower()}">{name}</button>' for name,folder in options.items())+'</div>'
    buttons = ''.join(f'<button data-src="{src(i)}" aria-pressed="{str(i==0).lower()}">{g["names"][i]}</button>' for i in indices)
    capture = f'<img width="1280" height="720" loading="lazy" src="{src(0)}" alt="{g["scene"]} in {g["names"][0]}">'
    if detail and len(g['names']) > 1:
        capture = f"""<div class="proof">
        <div class="exposure">{capture}
        <input type="range" min="0" max="100" value="50" aria-label="Comparison divider" hidden>
        </div>
        <div class="compare-bar" data-alternate="{g['picks'][1] if len(g['picks'])>1 else 1}" hidden>
        <button type="button" aria-pressed="false">Compare</button>
        <span aria-live="polite"></span></div></div>"""
    return f"""<div class="gallery" data-scene="{g['scene']}">
    {capture}
    <div class="presets" role="group" aria-label="Choose a view" hidden>{buttons}</div>
    {scenes}<span aria-live="polite" class="caption">{g['scene']} · {g['names'][0]}</span></div>"""


def game_section():
    if not games:
        return ''
    cards=''
    for g in games:
        action=f'<a class="cta" href="{g["url"]}">Play on itch.io ↗</a>' if g['status']=='live' else 'Coming soon'
        art=g.get('thumbnail',g['cover'])
        visual=f'<img loading="lazy" src="{art}" alt="{g["name"]}">'
        if g.get('trailer'):
            visual=f'<video controls playsinline preload="none" data-poster="{art}" src="{g["trailer"]}" aria-label="{g["name"]} gameplay"></video>'
        cards+=f"""<article class="game">{visual}
        <div><small>{g['genre']}</small><h3>{g['name']}</h3><p>{g['description']}</p>
        <div class="actions">{action}</div></div></article>"""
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
            images += f'<img data-slot="{i}" loading="lazy" src="{prefix}{p.get("themeFolder","media")}/{theme.lower()}.webp" alt="{title} in {theme}">'
            buttons += f'<button aria-pressed="{str(i == 0).lower()}">{theme}</button>'
        visual = f'''<div class="stage">{images}</div>
        <div class="controls" role="group" aria-label="Change theme" hidden>{buttons}
        <button class="motion" aria-label="Pause theme changes">Ⅱ</button></div>'''
    elif p.get('gallery'):
        visual = gallery(p,detail)
    else:
        visual = f'<img loading="lazy" src="{prefix}{p["preview"] if detail else p.get("thumbnail",p["preview"])}" alt="{p["name"]} preview">'
    if detail and p.get('trailer'):
        demo = ''
        if p.get('gallery'):
            demo = f'<section id="skies"><h2>{p.get("galleryTitle","Explore the collection")}</h2>{gallery(p, True)}</section>'
        if p.get('themes'):
            demo = f'<section id="try"><h2>One screen, three themes</h2><div class="demo">{visual}</div></section>'
        return f'''<section class="trailer">
        <div><small>{tag}</small><h1>{p["name"]}</h1>
        <p>{p.get("detail", p["description"])}</p>
        <div class="actions">{offer(p, slug + "/", True)}</div><div class="fit">{p.get("fit","")}</div></div>
        <video id="trailer" controls playsinline preload="none" poster="../{p.get("poster",p["share"])}" src="../{p["trailer"]}" aria-label="{p["name"]} demo"></video>
        </section><nav class="jump" aria-label="Product sections"><a href="#features">Features</a><a href="#compatibility">Compatibility</a><a href="#guide">Setup</a><a href="#faq">FAQ</a></nav>{demo}'''
    if not detail:
        if p.get('showcase')=='video':
            visual=f'<video playsinline controls preload="none" data-poster="{p.get("thumbnail",p["preview"])}" src="{p["trailer"]}" aria-label="{title} preview"></video>'
        elif p.get('gallery'):
            visual = visual.replace('<img ', f'<a href="{slug}/" aria-label="View {title}"><img ', 1).replace('<div class="presets"', '</a><div class="presets"', 1)
        elif not p.get("themes"):
            visual = f'<a href="{slug}/">{visual}</a>'
        return f"""<article class="product {p.get("layout","paired")}" id="{slug}" style="--accent:{p.get("accent","var(--deep)")}">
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
    <div class="demo" id="skies">{visual}</div></section>'''


def write(path, title, p, body):
    url = base + path
    urls.append(url)
    prefix = '../' if path else './'
    folder = root / path

    desc = escape(p['description'] if path else 'Explore Unity assets, developer guides and games by Whispering Bard.')
    home = '../' if path else ''
    links = f'<a id="products-tab" href="{home}#assets">Products</a>'
    if games:
        links += f'<a id="games-tab" href="{home}#games">Games</a>'
    guides = ''.join(f'<div><strong>{products[k]["name"]}</strong>'+''.join(
        f'<a href="{prefix}{k}/#{anchor}">{label}</a>' for anchor,label in [('guide','Setup'),('compatibility','Compatibility'),('faq','FAQ')] if products[k].get(anchor))+'</div>' for k in order if any(products[k].get(a) for a in ('guide','compatibility','faq')))
    schema={'@context':'https://schema.org','@type':'Product' if path else 'WebSite','name':p['name'] if path else 'Whispering Bard','url':url,'image':base+p['share'],'description':p['description'] if path else desc}
    if not path and games:
        schema['hasPart']=[{'@type':'VideoGame','name':g['name'],'description':g['description'],'image':base+g['cover'],**({'url':g['url']} if g['status']=='live' else {})} for g in games]
    if path and p['status']=='live':
        schema['offers']={'@type':'Offer','priceCurrency':'JPY' if p['price'].startswith('¥') else 'USD','price':p['price'][1:],'url':p['store']}
    structured=json.dumps(schema).replace('<',r'\u003c')
    motion = '' if (p.get('themes') if path else any(item.get("themes") for item in products.values())) else '<button class="motion solo" aria-label="Pause animation">Ⅱ</button>'
    emit(folder / 'index.html',f'''<!doctype html>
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
<meta name="twitter:title" content="{title}">
<meta name="twitter:description" content="{desc}">
<meta name="twitter:image" content="{base}{p['share']}">
<script type="application/ld+json">{structured}</script>
<link rel="icon" href="{prefix}media/mark.svg">
<link rel="stylesheet" href="{prefix}site.css?v=63">
<script defer src="{prefix}ink.js?v=63"></script>
<script defer src="{prefix}themes.js?v=63"></script>
</head><body style="--base-accent:{p.get('accent','var(--deep)') if path else 'var(--deep)'}">
<a href="#content" class="skip">Skip to content</a>
<header><a class="brand" href="{prefix}"><img width="42" height="42" src="{prefix}media/mark.svg" alt="">Whispering Bard</a>
<nav class="tabs" aria-label="Browse">{links}</nav><nav class="tools"><button class="music" hidden aria-label="Play notes when changing themes" aria-pressed="false" title="Theme sounds"><svg width="26" height="20" viewBox="0 0 26 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 8v4m5-9v14M12 6v8m5-12v16m5-11v6"/></svg><span>Sound off</span></button><a href="#contact">Support</a>{motion}</nav></header>
<main id="content">{body}
<section id="contact"><h2>Contact and support</h2><div class="guides">{guides}</div>
<p>For help with an asset, use the support address listed on the Whispering Bard publisher profile in the Unity Asset Store. Please include your Unity version, the render pipeline and the first error in the Console. For Star Wing, send a message through its BOOTH page.</p>
</section></main>
<footer>UI Look icons, avatars and background scenery were generated with AI. AI coding assistants helped create the Unity assets, demos and documentation. Star Wing was also made with the help of AI. The paper landscape illustrations on this site were also generated with AI.<br>
Unity is a trademark of Unity Technologies. Whispering Bard and its products are not affiliated with Unity Technologies or VRChat Inc.</footer>
</body></html>
''')


catalog = ''
for slug in order:
    p = products[slug]
    catalog += hero(slug, p)
    body = hero(slug,p,True)
    for anchor,label in [('guide','Setup'),('compatibility','Compatibility'),('faq','FAQ')]:
        if not p.get(anchor): body=body.replace(f'<a href="#{anchor}">{label}</a>','')
    body +=  '<section id="features"><h2>Inside ' + p['name'] + '</h2>'
    for heading, copy, *art in p.get('features',[]):
        image = f'<img loading="lazy" width="1400" height="787" src="../{art[0]}" alt="{art[1]}">' if art else ''
        body += f'<div class="row">{image}<div><h3>{heading}</h3><p>{copy}</p></div></div>'
    body += f'</section><section id="compatibility"><h2>Compatibility</h2><p>{p.get("limits","")}</p><dl>'
    for key, value in p.get('compatibility',[]):
        body += f'<dt>{key}</dt><dd>{value}</dd>'
    body += '</dl></section><section id="guide"><h2>First five minutes</h2><ol>'
    body += ''.join(f'<li>{step}</li>' for step in p.get('guide',[]))
    body += f'</ol>{p.get("manual","")}</section><section id="faq"><h2>Common questions</h2>'
    for q, a in p.get('faq',[]):
        body += f'<details><summary>{q}</summary><p>{a}</p></details>'
    body += '<div class="actions">' + offer(p, slug + "/", True) + '</div>'
    body+='</section>'
    import re
    for anchor in ('guide','compatibility','faq'):
        if not p.get(anchor):body=re.sub(f'<section id="{anchor}">.*?</section>','',body,flags=re.S)
    if not p.get('features'):body=body.replace('</h2></section>',f'</h2><p>{p["description"]}</p></section>')
    for other in p.get('related',[]):
        if other in products:
            body+=f'<aside class="related">Also from the studio <a href="../{other}/">{products[other]["name"]} →</a></aside>'
    write(slug + '/', f'{p["name"]} | {p["category"]} | Whispering Bard', p, body)

featured = products[order[0]] if order else {'share':'media/sky.webp'}
finder=''
if len(order)>1:
    finder='<nav class="finder" aria-label="Unity assets">'+(''.join(f'<a href="#{k}">{products[k]["name"]}</a>' for k in order) if len(order)<=4 else '<label>Find an asset <input type="search" placeholder="Name or category"></label><output></output>')+'</nav>'
write('', 'Whispering Bard | Unity assets for game developers', featured,
      '<div id="assets"><h1 class="sr">Unity assets by Whispering Bard</h1>'+finder+catalog+'</div>'+game_section())
for stale in (root/f.stem/'index.html' for f in (root/'_products').glob('*.json') if (root/f.stem/'index.html').is_file()):
    if stale.parent.name not in products and base+stale.parent.name+'/' in stale.read_text():
        emit(stale,'<!doctype html><meta name="robots" content="noindex"><a href="../">Whispering Bard</a>')
emit(root / 'sitemap.xml','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
                                  ''.join(f'<url><loc>{url}</loc></url>\n' for url in urls) + '</urlset>\n')
