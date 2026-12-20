"""Validate generated local routes, fragments and structured data without networking."""
from html.parser import HTMLParser
from urllib.parse import urljoin,urlsplit
import json,re
from catalog import ROOT,read

class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids=set()
        self.links=[]
    def handle_starttag(self,tag,attrs):
        for name,value in attrs:
            if name=='id':
                if value in self.ids:raise ValueError('Duplicate ID '+value)
                self.ids.add(value)
            if name in ('src','href','poster','data-src','data-poster'):self.links.append(value)

def check():
    docs={}
    for page in ['']+[slug+'/' for slug in read()[1]]:
        doc=Links()
        text=(ROOT/page/'index.html').read_text()
        doc.feed(text)
        json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>',text)[1])
        docs['/whispering-bard/'+page]=doc
    for route,doc in docs.items():
        for link in doc.links:
            url=urlsplit(urljoin(route,link))
            if url.scheme=='https':continue
            if url.path in docs:
                if url.fragment and url.fragment not in docs[url.path].ids:raise ValueError('Missing fragment '+link)
            elif not url.path.startswith('/whispering-bard/') or not (ROOT/url.path.removeprefix('/whispering-bard/')).is_file():
                raise ValueError('Broken link '+link)
    print('Checked',len(docs),'pages and',sum(len(d.links) for d in docs.values()),'references')
