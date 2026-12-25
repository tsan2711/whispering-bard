"""Serve only generated routes and public media. Safari requires byte ranges."""
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from urllib.parse import urlsplit
import mimetypes,re
from catalog import ROOT,read

def serve(port):
    class Handler(BaseHTTPRequestHandler):
        def do_HEAD(self):self.send_file(False)
        def do_GET(self):self.send_file(True)
        def send_file(self,body):
            path=urlsplit(self.path).path
            prefix='/whispering-bard/'
            if not path.startswith(prefix):return self.send_error(404)
            name=path[len(prefix):]
            if name.endswith('/') or not name:name+='index.html'
            file=ROOT/name
            if not (name in ('index.html','site.css','site.js','climb.js','sitemap.xml','cover.jpg','shot1-themes.jpg','shot2-screens.jpg','shot3-kit.jpg')
                    or re.fullmatch(r'media/[\w./-]+\.(?:webp|jpg|png|mp4|svg|avif|woff2|js|glb)',name)
                    or (re.fullmatch('[a-z0-9-]+/index.html',name) and name.split('/')[0] in read()[0])):
                return self.send_error(404)
            if not file.is_file() or file.resolve()!=file or '..' in name:return self.send_error(404)
            size=file.stat().st_size
            span=re.fullmatch(r'bytes=(\d+)-(\d*)',self.headers.get('Range',''))
            start,end=(int(span[1]),min(size-1,int(span[2] or size-1))) if span else (0,size-1)
            if start>end:return self.send_error(416)
            self.send_response(206 if span else 200)
            if span:self.send_header('Content-Range',f'bytes {start}-{end}/{size}')
            self.send_header('Accept-Ranges','bytes')
            self.send_header('Content-Type',mimetypes.guess_type(name)[0] or 'application/octet-stream')
            self.send_header('Content-Length',str(end-start+1))
            self.end_headers()
            if body:
                with file.open('rb') as stream:
                    stream.seek(start)
                    try:self.wfile.write(stream.read(end-start+1))
                    except (BrokenPipeError,ConnectionResetError):pass
    print(f'http://127.0.0.1:{port}/whispering-bard/',flush=True)
    ThreadingHTTPServer(('127.0.0.1',port),Handler).serve_forever()
