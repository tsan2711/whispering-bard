"""Render one unpublished draft in an isolated temporary Pages tree."""
import json
import shutil
import subprocess
import sys
import tempfile
from contextlib import contextmanager
from pathlib import Path

from catalog import ROOT, require, slug_ok


@contextmanager
def draft_site(key):
    slug_ok(key)
    local = ROOT / '.local'
    registry = local / 'sources' / (key + '.json')
    draft = local / 'drafts' / (key + '.json')
    require(draft.is_file() and registry.is_file(), 'No local draft for this slug')
    item = json.loads(draft.read_text())
    game = json.loads(registry.read_text())['game']
    require(item['status'] == 'draft', 'Only unpublished drafts are supported')
    for folder in ('_products', '_games'):
        require(not (ROOT / folder / draft.name).exists(), 'A catalog entry already owns this slug')
    with tempfile.TemporaryDirectory(prefix='bard-draft-') as folder:
        site = Path(folder).resolve()
        for name in ('build.py','catalog.py','site.css','site.js','climb.js','_site.json'):
            shutil.copyfile(ROOT / name, site / name)
        for name in ('_games','_products','media'):
            shutil.copytree(ROOT / name, site / name, symlinks=True)
        tools = site / 'tools'
        tools.mkdir()
        for name in ('sync.py','check_links.py','preview.py'):
            shutil.copyfile(ROOT / 'tools' / name, tools / name)
        staged = local / 'media' / key
        if staged.is_dir():
            require(staged.resolve() == staged, 'Invalid staging folder')
            target = site / 'media' / key
            require(target.resolve() == target, 'Invalid media folder')
            target.mkdir(exist_ok=True)
            for path in staged.iterdir():
                if path.is_file() and not path.is_symlink() and str(path.relative_to(local)) in json.dumps(item):
                    require(not (target / path.name).is_symlink(), 'Invalid media target')
                    shutil.copyfile(path, target / path.name)
        item['status'] = 'coming-soon'
        destination = site / ('_games' if game else '_products') / draft.name
        destination.write_text(json.dumps(item))
        for cmd in ('build','check'):
            subprocess.run([sys.executable,'tools/sync.py',cmd],cwd=site,check=True)
        yield site, '#games' if game else key + '/'


def preview(key,port):
    with draft_site(key) as (site,route):
        print(f'Local draft http://127.0.0.1:{port}/whispering-bard/{route}',flush=True)
        subprocess.run([sys.executable,'tools/sync.py','preview','--port',str(port)],cwd=site,check=True)
