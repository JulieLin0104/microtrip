"""Lightweight local static server for MicroTrip Mobile-First Web App."""
import http.server
import mimetypes
import os
import socketserver

PORT = 8000
ROOT_DIR = os.path.dirname(os.path.abspath(__file__))

mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("text/css", ".css")


class MicroTripHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT_DIR, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    with socketserver.TCPServer(("127.0.0.1", PORT), MicroTripHandler) as httpd:
        print(f"MicroTrip running at http://127.0.0.1:{PORT}")
        httpd.serve_forever()
