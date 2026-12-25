# Whispering Bard

Static GitHub Pages site at `/whispering-bard/`. Python 3.12+, Pillow for imports, FFmpeg and ffprobe for trailers. No runtime dependencies or publishing command.

## Daily use

```sh
python3 tools/sync.py add new-asset --source /path/to/release
python3 tools/sync.py update ui-look --dry-run
python3 tools/sync.py update --all
python3 tools/sync.py build
python3 tools/sync.py check
python3 tools/sync.py preview
```

Review a new draft with `python3 tools/sync.py preview --draft new-asset`. This renders a temporary copy at port 8469 as coming soon, with no purchase link. Supply the required fields first. Restart the draft preview after editing. The catalog, sitemap and generated files in the repository remain untouched. Use Ctrl+C to stop.

Open http://127.0.0.1:8468/whispering-bard/ in Safari. Preview serves saved output. Rebuild after changes. Run `python3 tools/test_sync.py` for disposable fixtures.

- Omit the slug to derive it from a folder. Use an explicit slug for version folders. Add `--game` for games. Use `update SLUG --source NEW_FOLDER` to rebind a release.
- Drafts, their media, candidate lists and machine paths stay under ignored `.local/`. Review `.local/drafts/SLUG.json`. The first confirmed visible state copies it to `_products/SLUG.json` or `_games/SLUG.json`, which becomes authoritative. The old draft remains a snapshot.
- An asset needs name, category, description, price like `$9.99`, preview and share. A game needs name, genre, description and cover. Live requires store (Unity package URL with a dollar price, or BOOTH item URL with a yen price like `¥800`) or url (itch.io). Review each claim against listing and QA. Supply missing fields manually.
- Sync reads named public fields, tracks source document changes and updates version and mapped media when unedited. Draft descriptions can follow the source until edited. Visible copy, art direction, price and status stay manual. Remove a mapped field to resume automatic updates. Existing UI Look and Bard Sky visuals are curated overrides. Their local registrations track version, document changes and hashes of discovered marketing media. The games also track landscape trailers and derivatives.
- Review with `--dry-run` and `git diff`. Only use confirmed amounts. Verify the checkout page, package identity and price in a public browser before live. The URL argument records the operator's check for the command and is compared with the catalog. The CLI does not verify a checkout.

```sh
python3 tools/sync.py set new-asset --status coming-soon --confirm
python3 tools/sync.py set new-asset --price '$9.99' --confirm
python3 tools/sync.py set new-asset --status live --verified-url "$VERIFIED_URL" --confirm
python3 tools/sync.py set new-asset --status archived --confirm
```

Rebuild and check after any change. Archived entries disappear from the catalog and sitemap. A previously generated page becomes a noindex link home. Existing tracked media and JSON can still be addressed on Pages. Never store private material there.

## Presentation and mapping

Use `--mapping /path/to/map.json` on add or update. Paths are relative to the selected source. Only select public marketing files. Example mapping follows.

```json
{
  "media": {"preview": "media/cover.png", "trailer": "media/demo.mp4"},
  "fields": {"version": {"file": "QA.md", "pattern": "Version ([0-9.]+)"}},
  "gallery": {"scene": "Demo", "names": ["Before", "After"], "picks": [0,1], "files": ["media/a.png","media/b.png"]}
}
```

Games use cover instead of preview. Ambiguous inputs remain unmapped. Inspect candidates in `.local/sources/SLUG.json`. To register a fresh checkout, use update with the appropriate product store folder, Bard Sky release folder or game root. For the current games map cover to production/store/cover-1920x1080.png and trailer to production/store/video-16x9.mp4.

- Default still, optional detail trailer. Set `showcase` to `video` for inline playback on the shelf. Use `themes` with three names and lower-case WebPs in `themeFolder`, or a gallery as above. Bard Sky illustrates numbered captures with multiple scenes. Choose one interaction. Multi-image detail galleries include a draggable comparison divider. The second entry in picks defines the default comparison against the first. Arrow keys adjust the focused slider and Escape exits comparison.
- `layout` accepts paired or wide. Live ranks first, then featured, then lower order. Use accent (#RRGGBB), cta, related (slugs), galleryTitle and galleryCTA. Search was removed with the paper design; bring it back when the shelf outgrows one scroll.
- See UI Look for feature rows, compatibility, guide and FAQ. Only simple trusted formatting is supported. A new interaction belongs in build.py, site.js and site.css. Every page must read and link correctly without JavaScript.
- `kind: character` puts an entry in the character select at the top of the home page and gives it the skill player page. It needs hero, thumbnail (face), skills, moves, code, numbers and made. `python3 tools/spirits.py [sun star moon] [--stills]` pulls their films and stills from the vfx-forge releases, read-only.
- Fonts are self-hosted under the SIL Open Font License; the license texts sit next to them in `media/fonts/`.

Local commits only after reviewing staged files. Publishing requires separate explicit owner approval.

## The 3D home page

`climb.js` drives the scroll and `media/world/` holds the scene. Rebuild with `sh tools/world/make.sh <work folder> [models]`; `models` also exports the meshes again from Blender. Characters are exported as posed, unrigged meshes because the packages are for sale. Without WebGL, with reduced motion or on slow machines the page keeps the films.

The tip button and the Donate link appear once `_site.json` has a tip page in `support.url`.
