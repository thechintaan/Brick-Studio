#!/usr/bin/env python3
"""Static dev server for Brick Studio.

Python's `python -m http.server` evaluates `os.getcwd()` eagerly, which the
preview sandbox denies with EPERM. This launcher avoids getcwd: it locates the
repo root from PWD / __file__ and binds the serve directory explicitly.
Kept path-agnostic so it works on any machine (the repo syncs across two).
"""
import functools
import http.server
import os
import socketserver
import sys

MARKER = "Brick Studio.dc.html"


def _guarded_getcwd():
    try:
        return os.getcwd()
    except OSError:
        return None


def _repo_root():
    candidates = [
        os.environ.get("PWD"),
        os.path.dirname(os.path.dirname(__file__)) if os.path.isabs(__file__) else None,
        _guarded_getcwd(),
    ]
    for cand in candidates:
        if cand and os.path.isfile(os.path.join(cand, MARKER)):
            return cand
    # Last resort (may raise if cwd is blocked).
    return os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


ROOT = _repo_root()
PORT = int(os.environ.get("PORT", "3000"))
sys.stderr.write(
    f"[dev-serve] __file__={__file__!r} PWD={os.environ.get('PWD')!r} ROOT={ROOT!r}\n"
)
sys.stderr.flush()

Handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)


class Server(socketserver.TCPServer):
    allow_reuse_address = True


with Server(("", PORT), Handler) as httpd:
    sys.stderr.write(f"[dev-serve] serving {ROOT!r} at http://localhost:{PORT}\n")
    sys.stderr.flush()
    httpd.serve_forever()
