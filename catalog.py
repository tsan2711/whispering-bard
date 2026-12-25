"""Shared validation for the static renderer and local importer."""
import json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SLUG = r'[a-z0-9]+(?:-[a-z0-9]+)*'
STATES = ('draft','coming-soon','live','archived')
RESERVED = {'assets','games','contact','media','tools','index','features','guide','faq','compatibility','wind','products-tab','games-tab','try','skies','trailer','content','skills','moves','characters','spirits','site'}

def require(ok, message):
    if not ok:
        raise ValueError(message)

def slug_ok(key):
    require(re.fullmatch(SLUG,key) and key not in RESERVED,'Invalid or reserved slug')

def validate(key,p,game,planned=()):
    slug_ok(key)
    require(isinstance(p,dict),'Expected object')
    require(p['status'] in STATES,'Invalid status')
    require(not re.search(r'@|/Users/|/home/|file:|localhost|javascript:|<script|on\w+\s*=',json.dumps(p),re.I),'Private or unsafe content')
    require(type(p.get('order',0)) is int and type(p.get('featured',False)) is bool,'Invalid order or featured')
    require(re.fullmatch('#[a-fA-F0-9]{6}',p.get('accent','#000000')),'Invalid accent')
    require(p.get('layout','paired') in ('wide','paired'),'Invalid layout')
    def media(path,video=False):
        require(re.fullmatch(r'media/(?:[\w-]+/)*[\w.-]+\.'+('mp4' if video else '(?:webp|jpg|png|avif)'),path) and (ROOT/path).resolve().is_relative_to(ROOT/'media') and (path in planned or (ROOT/path).is_file()),'Missing or invalid media '+path)
    require(isinstance(p.get('related',[]),list) and all(isinstance(k,str) and re.fullmatch(SLUG,k) for k in p.get('related',[])),'Invalid related list')
    for field in ('cover','preview','share','poster','thumbnail','icon','trailer'):
        if field in p: media(p[field],field=='trailer')
    if 'price' in p:
        require(re.fullmatch(r'\$(0|[1-9]\d*)\.\d\d|¥[1-9]\d*',p['price']),'Expected $0.00 or ¥800 format')
    if 'store' in p:
        require(re.fullmatch(r'https://assetstore\.unity\.com/packages/package/[1-9]\d*|https://whisperingbard\.booth\.pm/items/[1-9]\d*',p['store']),'Invalid Unity or Booth URL')
        require('price' not in p or ('booth.pm' in p['store'])==p['price'].startswith('¥'),'Booth prices are in yen, Unity prices in dollars')
    if 'url' in p:
        require(re.fullmatch(r'https://[a-z0-9-]+\.itch\.io/[a-z0-9-]+',p['url']),'Invalid itch URL')
    if p['status'] in ('draft','archived'): return
    allowed=set('name version status category act description detail price store fit limits preview share themes themeFolder trailer features compatibility guide manual faq related order accent cta gallery galleryTitle galleryCTA featured layout showcase icon poster thumbnail genre cover url catalog kind hero skills code moves numbers notes made'.split())
    require(set(p)<=allowed,'Unexpected catalog field')
    for value in re.findall(r'<[^>]+>',json.dumps({k:v for k,v in p.items() if k!='code'})):
        require(re.fullmatch(r'</?(?:b|strong|p|code|em)>',value),'Unsupported HTML')
    fields=['name','description']+(['genre','cover'] if game else ['category','price','preview','share'])
    if p['status']=='live': fields.append('url' if game else 'store')
    for field in fields:
        require(isinstance(p.get(field),str) and p[field].strip(),key+' needs '+field)
    for field in ('name','category','genre','description','detail','fit','act','limits','cta','galleryTitle','galleryCTA'):
        require(not re.search('[<>"]',p.get(field,'')),'Plain text required in '+field)
    for field in ('features','faq','compatibility'):
        for row in p.get(field,[]):
            require(isinstance(row,list) and len(row) in ((2,4) if field=='features' else (2,)) and all(isinstance(x,str) for x in row),field)
            if len(row)==4: media(row[2])
    require(isinstance(p.get('guide',[]),list) and all(isinstance(x,str) for x in p.get('guide',[])),'Invalid guide')
    require(not ('themes' in p and 'gallery' in p),'Choose one interactive showcase')
    require(p.get('showcase','auto') in ('auto','video'),'Invalid showcase')
    if p.get('showcase')=='video':require(p.get('trailer') and not p.get('gallery') and not p.get('themes'),'Video showcase needs a trailer only')
    require(p.get('kind','tool') in ('tool','character'),'Invalid kind')
    if p.get('kind')=='character':
        for field in ('hero','thumbnail','skills','code','moves','numbers','made'): require(p.get(field),'Character needs '+field)
        media(p['hero'],True)
        for film,still,*_ in [*p['skills'],p['moves']]:
            media(film,True)
            media(still)
    if 'themes' in p:
        require(len(p['themes'])==3 and len(set(p['themes']))==3,'Three themes required')
        for t in p['themes']: media(p.get('themeFolder','media')+'/'+t.lower()+'.webp')
    if 'gallery' in p:
        g=p['gallery']
        require(g['scene'] and g['names'] and g['picks'][0]==0 and all(type(i)==int and 0<=i<len(g['names']) for i in g['picks']),'Invalid gallery')
        require(all(isinstance(v,str) and v.strip() and not re.search('[<>"]',v) for v in [g['scene'],*g['names'],*g.get('scenes',{})]),'Invalid gallery labels')
        if 'files' in g:
            require(len(g['files'])==len(g['names']) and not g.get('scenes'),'Invalid files')
            for path in g['files']:media(path)
        for folder in ([] if 'files' in g else [g['folder'],*g.get('scenes',{}).values()]):
            for i,name in enumerate(g['names']):
                require(isinstance(name,str) and name.strip(),'Missing label')
                media(f'{folder}/{i:02}.webp')

def read():
    products,games={},{}
    seen=set()
    for collection,folder in ((products,'_products'),(games,'_games')):
        for f in sorted((ROOT/folder).glob('*.json')):
            p=json.loads(f.read_text())
            require(f.stem not in seen,'Duplicate slug')
            seen.add(f.stem)
            validate(f.stem,p,collection is games)
            if p['status'] in ('coming-soon','live'): collection[f.stem]=p
    def rank(k):
        item=(products.get(k) or games[k])
        return (item['status']!='live',not item.get('featured'),item.get('order',100),k)
    for p in products.values():
        require(set(p.get('related',[]))<=seen,'Unknown related slug')
    return products, sorted(products,key=rank), [games[k] for k in sorted(games,key=rank)]
