"""Static walking-map preview. Run from the checkout with Python 3."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

SITE = Path(__file__).resolve().parents[1] / "site"
FILES = {"life.html", "life.css", "city2d.html", "city2d.css", "city2d.js",
         "city2d-reactions.js","city2d-lesson.js","city2d-everyday.js","city2d-art.js", "city2d-sport.js","city2d-escort.js","city2d-quay.js","city2d-witness.js","city2d-trades.js","city2d-projection.js","city2d-orbit.js","city2d-cull.js","city2d-body.js","city2d-catalog.js","city2d-coachwork.js","city2d-incident.js","city2d-cab.js","city2d-network.js","city2d-towers.js","city2d-boulevard.js","city2d-corridors.js","city2d-streets.js","city2d-fleet.js","city2d-traffic.js","city2d-vehicles.js","city2d-pocket.js","city2d-service.js","city2d-atlas.js", "city2d-online.js", "city2d-crowd.js", "city2d-transit.js", "city2d-region.js", "city2d-roam.js", "city-lab-engine.mjs", "city2d-society.js", "city2d-jobs.js", "city2d-territories.js"}


class Preview(BaseHTTPRequestHandler):
    def do_GET(self):
        name = urlsplit(self.path).path.lstrip("/") or "life"
        if name in ("life", "city2d"):
            name += ".html"
        if name not in FILES:
            self.send_error(404, "Only /life and /city2d are available in this preview")
            return
        data = (SITE / name).read_bytes()
        if name == "life.html":
            data = data.replace(b'class="primary" href="/open-world"', b'class="primary" href="/city2d"', 1)
        mime = {"html": "text/html", "css": "text/css"}.get(name.split(".")[-1], "text/javascript")
        self.send_response(200)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


if __name__ == "__main__":
    ThreadingHTTPServer(("", 3000), Preview).serve_forever()
