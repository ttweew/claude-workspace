# Zenodo 的 MM-Fit 錄影：本機的小伺服器，ffmpeg 要哪一段就只抓那一段（8 MB 一塊、放在硬碟、同時最多 6 個 curl）
# 用法：python3 -I range_proxy.py <sizes.json> <cache 資料夾> <port>；網址 http://127.0.0.1:<port>/w05
import json, os, re, subprocess, sys, threading, time
from concurrent.futures import ThreadPoolExecutor
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
SIZES = json.load(open(sys.argv[1])); CACHE = sys.argv[2]; PORT = int(sys.argv[3])
BLOCK = 8 * 1024 * 1024; UA = 'Mozilla/5.0 (research data download)'
pool = ThreadPoolExecutor(6); locks = {}; guard = threading.Lock(); stats = {'bytes': 0, 'blocks': 0, 'retries': 0}
def path(w, i): return os.path.join(CACHE, f'{w}_{i}.bin')
def fetch(w, i):
    with guard: lock = locks.setdefault((w, i), threading.Lock())
    with lock:
        p = path(w, i); size = SIZES[w]; a = i * BLOCK; b = min(size, a + BLOCK) - 1; want = b - a + 1
        if os.path.exists(p) and os.path.getsize(p) == want: return p
        for k in range(6):
            tmp = p + '.part'
            r = subprocess.run(['curl', '-s', '-L', '--max-time', '180', '-A', UA, '-r', f'{a}-{b}', '-o', tmp, '-w', '%{http_code}',
                                f'https://zenodo.org/records/7672767/files/{w}_rgb.mp4?download=1'], capture_output=True, text=True)
            if r.stdout == '206' and os.path.exists(tmp) and os.path.getsize(tmp) == want:
                os.replace(tmp, p); stats['bytes'] += want; stats['blocks'] += 1; return p
            stats['retries'] += 1; time.sleep(3 * (k + 1))
        raise IOError(f'{w} block {i}: {r.stdout}')
class H(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *a): pass
    def do_GET(self):
        if self.path == '/stats':
            body = json.dumps(stats).encode(); self.send_response(200); self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body); return
        w = self.path.strip('/')
        if w not in SIZES: self.send_response(404); self.send_header('Content-Length', '0'); self.end_headers(); return
        size = SIZES[w]; m = re.match(r'bytes=(\d+)-(\d*)$', self.headers.get('Range', ''))
        a = int(m.group(1)) if m else 0; b = int(m.group(2)) if m and m.group(2) else size - 1
        if a >= size: self.send_response(416); self.send_header('Content-Length', '0'); self.end_headers(); return
        b = min(b, size - 1)
        self.send_response(206 if m else 200); self.send_header('Accept-Ranges', 'bytes'); self.send_header('Content-Length', str(b - a + 1))
        if m: self.send_header('Content-Range', f'bytes {a}-{b}/{size}')
        self.end_headers()
        pos = a
        try:
            while pos <= b:
                i = pos // BLOCK
                # 先把後面兩塊也叫好（ffmpeg 照順序讀）；開檔、跳著讀的時候 ffmpeg 很快就會斷線，不會抓太多
                if pos > a:
                    for j in (i + 1, i + 2):
                        if j * BLOCK < size and j * BLOCK <= b and not os.path.exists(path(w, j)): pool.submit(fetch, w, j)
                with open(fetch(w, i), 'rb') as f:
                    f.seek(pos - i * BLOCK)
                    while pos <= b:
                        chunk = f.read(min(262144, b - pos + 1))
                        if not chunk: break
                        self.wfile.write(chunk); pos += len(chunk)
        except (BrokenPipeError, ConnectionResetError): self.close_connection = True
        except IOError as e: print('ERR', e, flush=True); self.close_connection = True
ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
