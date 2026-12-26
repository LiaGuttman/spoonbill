"""Tell search engines (Bing, Yandex, Seznam, Naver and others that share IndexNow) which pages changed.

Run it after a push has gone live:

    python3 tools/indexnow.py                  # pages changed in the last commit: shows them, sends nothing
    python3 tools/indexnow.py --since 2df9908  # pages changed since that commit
    python3 tools/indexnow.py --all            # every page in the sitemap
    python3 tools/indexnow.py ... --send       # really send

It sends only public page addresses of spoonbill.liaguttman.com, never anything from a bird file.
The key comes from build.py, which also publishes it as docs/<key>.txt so search engines can check it.
"""
import json, os, re, ssl, subprocess, sys, urllib.request

def tls():
    """Python from python.org on a Mac has no certificates of its own, so fall back to the system's list."""
    c = ssl.create_default_context()
    if not c.get_ca_certs() and not os.environ.get('SSL_CERT_FILE'):
        for f in ('/etc/ssl/cert.pem', '/etc/ssl/certs/ca-certificates.crt'):
            if os.path.exists(f):
                c.load_verify_locations(f); break
    return c

SITE = 'https://spoonbill.liaguttman.com'
args = sys.argv[1:]
send = '--send' in args
key = re.search(r"INDEXNOW_KEY='([0-9a-f]+)'", open('build.py', encoding='utf-8').read())[1]

if '--all' in args:
    urls = re.findall(r'<loc>([^<]+)</loc>', open('docs/sitemap.xml', encoding='utf-8').read())
else:
    since = args[args.index('--since') + 1] if '--since' in args else 'HEAD~1'
    files = subprocess.run(['git', 'diff', '--name-only', since, 'HEAD', '--', 'docs/'], capture_output=True, text=True, check=True).stdout.split()
    urls = []
    for f in files:
        if not f.endswith('.html') or f.endswith('404.html'):
            continue
        path = f[len('docs/'):]
        urls.append(SITE + '/' + (path[:-len('index.html')] if path.endswith('index.html') else path))

if not urls:
    sys.exit('No changed pages.')
print('\n'.join(urls))
if not send:
    sys.exit(f'\n{len(urls)} pages. Nothing sent: add --send to submit them.')

body = json.dumps({'host': SITE.split('//')[1], 'key': key, 'keyLocation': f'{SITE}/{key}.txt', 'urlList': urls}).encode()
req = urllib.request.Request('https://api.indexnow.org/indexnow', data=body, headers={'Content-Type': 'application/json; charset=utf-8', 'User-Agent': 'SpoonbillIndexNow/1.0'})
with urllib.request.urlopen(req, timeout=30, context=tls()) as r:
    print(f'\nSent {len(urls)} pages: {r.status} {r.reason}')
