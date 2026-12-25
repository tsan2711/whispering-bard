"""Exercise the CLI in a throwaway site, without touching the working catalog."""
import hashlib,json,shutil,subprocess,sys,tempfile
from pathlib import Path
from PIL import Image
repo=Path(__file__).resolve().parents[1]

def run(*args,fail=False):
    result=subprocess.run([sys.executable,'tools/sync.py',*args],cwd=site,capture_output=True,text=True)
    assert bool(result.returncode)==fail,(args,result.stdout,result.stderr)

def snapshot():
    return {p.relative_to(site):hashlib.sha256(p.read_bytes()).digest() for p in site.rglob('*') if p.is_file() and '__pycache__' not in p.parts}

def exercise(folder):
    global site
    site=Path(folder)/'site'
    site.mkdir()
    for name in ('build.py','catalog.py','site.css','site.js','climb.js','_site.json'):shutil.copy(repo/name,site)
    for name in ('tools','media','_products','_games'):shutil.copytree(repo/name,site/name)
    src=Path(folder)/'sample'
    src.mkdir()
    (src/'listing.md').write_text('## name\nSample\n## price\n8.00\n## category\nTools\n## versionName\n1.0\n## elevatorPitch\nTest preview')
    Image.new('RGB',(1600,900),'teal').save(src/'cover.png')
    mapping=src/'map.json'
    mapping.write_text('{"media":{"preview":"cover.png"}}')
    run('build')
    run('add','automatic','--source',src)
    assert json.loads((site/'.local/drafts/automatic.json').read_text())['preview']
    original=snapshot()
    cmd=['add','--source',src,'--mapping',mapping]
    run(*cmd,'--dry-run')
    assert original==snapshot()
    run(*cmd)
    assert not (site/'media/sample').exists()
    run(*cmd,fail=True)
    run('build')
    assert 'Sample' not in (site/'index.html').read_text() and not (site/'sample').exists()
    draft=site/'.local/drafts/sample.json'
    p=json.loads(draft.read_text())
    assert Image.open(site/'.local'/p['thumbnail']).width==680 and Image.open(site/'.local'/p['share']).size==(1200,630)
    p.update(description='Manual edit',store='https://assetstore.unity.com/packages/package/999999999')
    draft.write_text(json.dumps(p))
    before=snapshot()
    subprocess.run([sys.executable,'-c', '''import sys
sys.path.insert(0,'tools')
from draft import draft_site
with draft_site("sample") as (tree,route):
    assert route=="sample/"
    assert "Manual edit" in (tree/route/"index.html").read_text()
    assert "999999999" not in (tree/route/"index.html").read_text()
'''],cwd=site,check=True)
    assert before==snapshot()
    run('set','sample','--status','coming-soon','--confirm')
    run('build')
    page=site/'sample/index.html'
    assert 'Manual edit' in page.read_text() and p['store'] not in page.read_text()
    assert '/sample/' in (site/'sitemap.xml').read_text() and 'og:title' in page.read_text()
    run('set','sample','--status','live','--confirm',fail=True)
    run('set','sample','--status','live','--verified-url',p['store'],'--confirm')
    (src/'listing.md').write_text('## name\nSample\n## price\n9.00\n## versionName\n1.1\n## elevatorPitch\nChanged')
    run('update','--all')
    updated=json.loads((site/'_products/sample.json').read_text())
    assert updated['version']=='1.1' and updated['price']=='$8.00'
    run('build')
    assert p['store'] in page.read_text() and 'Manual edit' in page.read_text()
    before=snapshot()
    run('update','--all')
    run('build')
    assert before==snapshot()
    run('set','sample','--status','archived','--confirm')
    run('build')
    assert 'noindex' in page.read_text() and '/sample/' not in (site/'sitemap.xml').read_text()
    shown=(site/'index.html').read_text().count('<article class="product ')
    yen=dict(p,name='Yen',status='live',price='¥800',store='https://whisperingbard.booth.pm/items/123')
    yen_file=site/'_products/yen.json'
    yen_file.write_text(json.dumps(yen))
    run('build')
    text=(site/'yen/index.html').read_text()
    assert 'BOOTH ↗' in text and '¥800 JPY' in text and '"priceCurrency": "JPY", "price": "800"' in text
    yen_file.write_text(json.dumps(dict(yen,price='$8.00')))
    run('build',fail=True)
    yen_file.unlink()
    for i in range(28):
        p.update(name=f'Sample {i}',status='coming-soon',layout='wide' if i%4==0 else 'paired')
        (site/f'_products/test-{i}.json').write_text(json.dumps(p))
        if i in (2,7,27):
            run('build')
            run('check')
            assert (site/'index.html').read_text().count('<article class="product ')==i+1+shown
    print('PASS draft, dry-run, duplicate, thumbnail, override, live guard, BOOTH yen, SEO, repeat, archive, 5/10/30')

if __name__=='__main__':
    with tempfile.TemporaryDirectory() as folder: exercise(folder)
