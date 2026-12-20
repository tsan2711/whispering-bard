# Whispering Bard

Edit a product in `_products/` or copy an existing JSON file under a new URL slug.
Use trusted HTML in guide, manual and FAQ copy. Use paths relative to the site root for media.
For a single preview image omit themes. For the interactive theme switcher supply three names matching
lowercase WebP filenames under media. The trailer is optional.

Keep status at `coming-soon` until the public package URL works. Change to `live` to show the store link.
Run `python3 build.py` and include generated HTML and sitemap changes in the commit.
GitHub Pages serves the checked-in files directly.

For local preview from the repository root run

```sh
preview=$(mktemp -d)
ln -s "$PWD" "$preview/whispering-bard"
python3 -m http.server 8453 --bind 127.0.0.1 --directory "$preview"
```

Open http://127.0.0.1:8453/whispering-bard/ and check #contact.
