"""Local-only source registry. Only selected media and reviewed fields leave .local."""
import shutil, os, argparse, difflib, hashlib, json, re, subprocess, sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from catalog import ROOT, STATES, read, require, slug_ok, validate

LOCAL=ROOT/'.local'
def load(f):
    return json.loads(f.read_text()) if f.exists() else {}

def save(path,value):
    text=json.dumps(value,indent=2,ensure_ascii=False)+'\n'
    before=path.read_text() if path.exists() else ''
    if before==text: return
    if not path.is_relative_to(LOCAL):
        print(''.join(difflib.unified_diff(before.splitlines(True),text.splitlines(True),'previous',path.name)))
    elif path.parent.name=='drafts':
        old=json.loads(before or '{}')
        print('Draft changes:',', '.join(k for k in sorted(set(old)|set(value)) if old.get(k)!=value.get(k)))
    else: print('local:',path.name)
    if not args.dry_run:
        path.parent.mkdir(exist_ok=True,parents=True)
        path.write_text(text)

def source_file(src,name):
    rel=Path(name)
    require(not rel.is_absolute() and not any(s.startswith('.') or re.search(r'secret|token|private|password|credential|personal',s,re.I) for s in rel.parts),'Unsafe source path')
    f=src/rel
    require(f.resolve()==f and f.is_file(),'Missing file or symlink in source')
    return f

def discover(src):
    kinds={}
    for sub in ('','media','out','gallery','production/store','store','store/out','screenshots'):
        directory=src/sub
        if not directory.is_dir() or directory.resolve()!=directory: continue
        for f in sorted(directory.iterdir()):
            if not f.is_file() or f.is_symlink() or f.name.startswith('.'):continue
            if f.suffix.lower() not in ('.jpg','.png','.jpeg','.webp','.mp4','.mov','.avif'): continue
            if re.search('secret|token|private|password|credential|personal',f.name,re.I):continue
            n=f.name.lower()
            kind='trailer' if n.endswith(('.mp4','.mov')) else next((k for k in ('cover','icon','shot','card','poster') if k in n),'gallery')
            kinds.setdefault(kind,[]).append(str(f.relative_to(src)))
    return kinds

def inspect_source(src,mapping):
    fields={}
    docs=[]
    for name in ('README.md','QA.md','listing.md','store/listing.md','production/store/itch-page.md','itch-page.md','metadata.json'):
        if not (src/name).is_file():continue
        f=source_file(src,name)
        require(f.stat().st_size<2000000,'Oversize metadata')
        text=f.read_text()
        docs.append(name)
        if name.endswith('.json'):
            obj=json.loads(text)
            fields.update({k:obj[k] for k in ('name','description','version','category','price','genre') if k in obj})
        elif name.endswith('listing.md'):
            for k,v in re.findall(r'^## (name|versionName|category|price|elevatorPitch)\s*\n([^\n]+)',text,re.M):
                fields[{'versionName':'version','elevatorPitch':'description'}.get(k,k)]=v
        elif name.endswith('itch-page.md'):
            for k,v in re.findall('^(Title|Short): (.+)',text,re.M): fields['name' if k=='Title' else 'description']=v
        else:
            # README / QA are evidence for review only. Never copy their prose.
            docs[-1]+=' ('+str(len(re.findall('^#+ ',text,re.M)))+' headings)'
    print('Source documents',', '.join(docs))
    for field,rule in mapping.get('fields',{}).items():
        require(field in ('version','name','description','category','genre','price'),'Invalid field')
        f=source_file(src,rule['file'])
        require(f.name.lower() in ('listing.md','readme.md','qa.md','metadata.json','itch-page.md'),'Unsupported document')
        match=re.search(rule['pattern'],f.read_text(),re.M)
        require(match and match.lastindex,'Mapping needs a matching capture group')
        fields[field]=match.group(1)
    return fields

def convert(src,key,role,rel,staging):
    from PIL import Image,ImageOps
    f=source_file(src,rel)
    video=role=='trailer'
    require(f.suffix.lower() in (('.mp4','.mov') if video else ('.png','.jpg','.jpeg','.webp','.avif')),'Bad media type')
    with f.open('rb') as stream:
        digest=hashlib.file_digest(stream,'sha256').hexdigest()[:16]
    dest=Path('media')/key
    outputs={}
    def target(kind):
        out=dest/(kind+'-'+digest+('.mp4' if kind=='trailer' else '.jpg' if kind=='poster' else '.webp'))
        outputs[kind]=str(out)
        path=staging/out
        require(path.resolve()==path,'Unsafe output')
        if path.exists():return
        print('+',out)
        if not args.dry_run:
            path.parent.mkdir(exist_ok=True,parents=True)
            return path
    if f.stat().st_size>10000000:print('Large source:',role)
    if video:
        for kind,options in [('trailer',['-vf',"scale='min(1280,iw)':-2",'-c:v','libx264','-preset','veryfast','-crf','25','-pix_fmt','yuv420p','-movflags','+faststart','-c:a','aac']),('poster',['-frames:v','1','-vf','scale=960:-2'])]:
            path=target(kind)
            if path:
                tmp=path.with_suffix(f'.{os.getpid()}.part'+path.suffix)
                subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-protocol_whitelist','file','-f','mov','-i',str(f),'-map_metadata','-1',*options,str(tmp)],check=True)
                if kind=='trailer':
                    subprocess.run(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=width',str(tmp)],check=True)
                tmp.replace(path)
    else:
        im=ImageOps.exif_transpose(Image.open(f))
        if im.width<720 and role!='icon':print('Low resolution:',role)
        if role!='icon' and not 1.35<=im.width/im.height<=2:print('Check crop:',role)
        for kind,size in ([(role,(1440,1080)),('thumbnail',(680,540)),('share',(1200,630))] if role in ('cover','preview') else [(role,(1440,1080))]):
            path=target(kind)
            if path:
                image=ImageOps.fit(im,size) if kind=='share' else im.copy()
                image.thumbnail(size)
                image.info.clear()
                tmp=path.with_suffix(f'.{os.getpid()}.part.webp')
                image.save(tmp,quality=83)
                tmp.replace(path)
    return outputs

def sync(key):
    slug_ok(key)
    registry=LOCAL/'sources'/(key+'.json')
    config=load(registry)
    files=[ROOT/f'_{kind}s/{key}.json' for kind in ('product','game')]
    existing=next((f for f in files if f.exists()),None)
    if args.command=='add':
        require(not existing and not config,'Slug already exists')
    if args.source:
        require(not Path(args.source).expanduser().is_symlink(),'Select the source folder directly')
        config['source']=str(Path(args.source).expanduser().resolve())
    require('source' in config,'Register this slug with --source')
    src=Path(config['source'])
    require(src.is_dir() and src!=Path.home() and src.parent!=src,'Select a product folder')
    if args.mapping:
        require(Path(args.mapping).is_file(),'Mapping file missing')
        config['mapping']=load(Path(args.mapping))
    mapping=config.setdefault('mapping',{})
    game=(existing==files[1]) if existing else config.get('game',args.game or (src/'production/store').exists() or (src/'itch-page.md').exists())
    config['game']=game
    file=existing or LOCAL/'drafts'/(key+'.json')
    p=load(file) or {'status':'draft'}
    fields=inspect_source(src,mapping)
    evidence={}
    for name in ('listing.md','store/listing.md','QA.md','README.md','metadata.json','production/store/itch-page.md'):
        if (src/name).is_file():
            evidence[name]=hashlib.sha256(source_file(src,name).read_bytes()).hexdigest()
    if 'evidence' in config and config['evidence']!=evidence:
        print('Source documents changed. Review claims, compatibility and disclosure.')
    config['evidence']=evidence
    fresh=not existing and not load(file)
    assets=discover(src)
    # Flag changes to curated originals without replacing hand-edited captures.
    if existing and not mapping.get('media') and not mapping.get('gallery'):
        fingerprints={}
        for files in assets.values():
            for rel in files:
                with source_file(src,rel).open('rb') as stream:
                    fingerprints[rel]=hashlib.file_digest(stream,'sha256').hexdigest()
        previous=config.get('originals')
        if previous is not None:
            changed=sum(previous.get(k)!=fingerprints.get(k) for k in previous.keys()|fingerprints.keys())
            if changed:print(f'{changed} source media changes. Review curated images and trailer.')
        config['originals']=fingerprints
    if fresh:
        print('Candidates:',{k:len(v) for k,v in assets.items()})
        config['candidates']=assets
        if 'media' not in mapping:
            selected={}
            for kind in ('cover','icon','trailer'):
                choices=assets.get(kind,[])
                if len(choices)>1:
                    choices=[v for v in choices if '1920x1080' in v or '16x9' in v]
                if len(choices)==1:
                    selected['preview' if kind=='cover' and not game else kind]=choices[0]
            mapping['media']=selected
        p.update({k:v for k,v in fields.items() if k in ('name','category','description','genre')})
        if 'price' in fields and re.fullmatch(r'\d+\.\d\d',str(fields['price'])):p['price']='$'+str(fields['price'])
    if 'price' in fields and p.get('price','').lstrip('$')!=str(fields['price']):print('Price differs. Review manually.')
    auto={}
    if not existing:
        auto.update({k:v for k,v in fields.items() if k in ('name','description','category','genre')})
    if 'version' in fields:
        require(re.fullmatch(r'\d+(?:\.\d+){1,3}',str(fields['version'])),'Check version')
        auto['version']=fields['version']
    staging=ROOT if existing else LOCAL
    for role,rel in mapping.get('media',{}).items():
        require(role in ('icon','cover','preview','trailer','poster','share'),'Unsupported media role')
        auto.update(convert(src,key,role,rel,staging))
    if 'gallery' in mapping:
        gallery=mapping['gallery']
        paths=[convert(src,key,'view',rel,staging)['view'] for rel in gallery['files']]
        auto['gallery']={**gallery,'files':paths}
        require(len(paths)==len(gallery['names']),'Missing gallery labels')
    for k,v in auto.items():
        if k not in p or p[k]==config.get('previous',{}).get(k):p[k]=v
        elif p[k]!=v: print('Keeping override:',k)
    config['previous']=auto
    planned=[v for v in auto.values() if isinstance(v,str)]+auto.get('gallery',{}).get('files',[])
    if not existing:
        planned.extend(str(f.relative_to(LOCAL)) for f in (LOCAL/'media'/key).glob('*') if f.is_file())
    validate(key,p,game,planned if args.dry_run or not existing else ())
    save(file,p)
    save(registry,config)

def main():
    cmd=args.command
    if args.draft:
        require(cmd=='preview' and not args.dry_run,'Use preview --draft SLUG')
        from draft import preview
        preview(args.draft,args.port or 8469)
        return
    if args.dry_run:require(cmd in ('add','update','set'),'Use check for read-only builds')
    if cmd in ('build','check','preview'):
        read()
        if cmd=='preview':
            from preview import serve
            serve(args.port or 8468)
        else: subprocess.run([sys.executable,str(ROOT/'build.py')]+(['--check'] if cmd=='check' else []),check=True)
        if cmd=="check":
            from check_links import check
            check()
        return
    if cmd=='update' and args.all:
        require(not args.source and not args.mapping and not args.slug,'Do not remap a whole catalog')
        keys=sorted((LOCAL/'sources').glob('*.json'))
        require(keys,'No local sources')
        for f in keys:print(f.stem);sync(f.stem)
        return
    key=args.slug or (re.sub('[^a-z0-9]+','-',Path(args.source).resolve().name.lower()).strip('-') if args.source else '')
    slug_ok(key)
    if cmd in ('add','update'):sync(key);return
    files=[ROOT/f'_{kind}s/{key}.json' for kind in ('product','game')]
    draft=LOCAL/'drafts'/(key+'.json')
    file=next((f for f in files if f.exists()),draft)
    p=load(file)
    require(p,'Unknown slug')
    game=file==files[1] or (file==draft and load(LOCAL/'sources'/(key+'.json'))['game'])
    if args.price:
        require(args.confirm,'Confirm the reviewed price')
        p['price']=args.price
    if args.status:
        require(args.confirm,'Confirm the status')
        if args.status=='live':require(args.verified_url and args.verified_url==p.get('url' if game else 'store'),'Pass the verified public URL')
        p['status']=args.status
    staged=[]
    if file==draft:
        for path in (LOCAL/'media'/key).glob('*'):
            rel=str(path.relative_to(LOCAL))
            if path.is_file() and path.resolve()==path and rel in json.dumps(p):
                staged.append(rel)
    validate(key,p,game,staged)
    if file==draft and p['status'] in ('coming-soon','live'):
        file=files[int(game)]
        for rel in staged:
            target=ROOT/rel
            require(target.resolve()==target,'Unsafe media destination')
            if not args.dry_run and not target.exists():
                target.parent.mkdir(exist_ok=True,parents=True)
                shutil.copyfile(LOCAL/rel,target)
    save(file,p)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('command',choices=['add','update','set','check','build','preview'])
    parser.add_argument('slug',nargs='?')
    for flag in ('source','mapping','price','verified-url'):parser.add_argument('--'+flag)
    for flag in ('dry-run','all','game','confirm'):parser.add_argument('--'+flag,action='store_true')
    parser.add_argument('--status',choices=STATES)
    parser.add_argument('--port',type=int)
    parser.add_argument('--draft')
    args=parser.parse_args()
    try:main()
    except (ValueError,KeyError,FileNotFoundError,subprocess.CalledProcessError) as e:
        sys.exit(str(e) if isinstance(e,(ValueError,KeyError)) else 'Missing input or command failed')
