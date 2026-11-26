#!/usr/bin/env python3
"""Servidor local de pruebas para Dodogioo (solo para desarrollo; no se usa en producción).

  python3 dev-server.py            → http://127.0.0.1:8080

· Sirve el sitio con las mismas cabeceras de seguridad (CSP) que netlify.toml.
· Simula la función de Netlify en POST /.netlify/functions/send-consultation:
  valida y arma el correo con el MISMO código del servidor (netlify/functions/lib) usando el
  motor JavaScript de macOS (jsc), imprime el asunto y el texto en esta terminal y guarda el
  correo completo como HTML en .dev-preview/ (ábrelo en el navegador). No envía nada.
  Si jsc no está disponible, solo comprueba que llegue un JSON y responde éxito.
"""
import http.server, json, os, re, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.abspath(__file__))
LIB = os.path.join(ROOT, "netlify", "functions", "lib")
ENDPOINT = "/.netlify/functions/send-consultation"
JSC = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"


def csp_from_netlify_toml():
    toml = open(os.path.join(ROOT, "netlify.toml"), encoding="utf-8").read()
    m = re.search(r'Content-Security-Policy = "([^"]+)"', toml)
    return m.group(1) if m else None


def run_server_logic(payload):
    """Ejecuta validate + message con jsc. Devuelve el resultado como dict, o None si no hay jsc."""
    if not os.path.exists(JSC):
        return None
    mods = ["validate", "email", "process"]
    parts = ["var __mods={},__cache={};"
             "function require(n){n=n.replace(/^.*\\//,'').replace(/\\.js$/,'');"
             "if(!__cache[n]){var m={exports:{}};__cache[n]=m;__mods[n](m,m.exports,require);}return __cache[n].exports;}"]
    for name in mods:
        src = open(os.path.join(LIB, name + ".js"), encoding="utf-8").read()
        parts.append("__mods[%s]=function(module,exports,require){%s\n};" % (json.dumps(name), src))
    parts.append("var r=require('process').processConsultation(%s,{now:new Date()});" % json.dumps(payload))
    parts.append("print(JSON.stringify(r.ok?{ok:true,subject:r.email.subject,text:r.email.text,html:r.email.html,"
                 "photos:r.value.photos.length}:{ok:false,errors:r.errors}));")
    with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as f:
        f.write("\n".join(parts))
        path = f.name
    try:
        out = subprocess.run([JSC, path], capture_output=True, text=True, timeout=30)
        return json.loads(out.stdout.strip().splitlines()[-1])
    except Exception as e:  # noqa: BLE001
        print("  (no se pudo ejecutar jsc: %s)" % e)
        return None
    finally:
        os.unlink(path)


class Handler(http.server.SimpleHTTPRequestHandler):
    csp = csp_from_netlify_toml()

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        if self.csp:
            self.send_header("Content-Security-Policy", self.csp)
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def reply(self, status, body):
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        if self.path != ENDPOINT:
            return self.reply(404, {"ok": False, "error": "not_found"})
        length = int(self.headers.get("Content-Length", 0))
        try:
            payload = json.loads(self.rfile.read(length) or b"{}")
        except ValueError:
            return self.reply(400, {"ok": False, "error": "bad_json"})
        photos = payload.get("photos", []) if isinstance(payload, dict) else []
        print("\n━━ POST %s — %d foto(s), %d KB de fotos ━━" % (ENDPOINT, len(photos), sum(len(p) for p in photos if isinstance(p, str)) * 3 // 4 // 1024))
        result = run_server_logic(payload)
        if result is None:
            print("  (sin jsc: no se validó ni se armó el mensaje)")
            return self.reply(200, {"ok": True, "mock": True})
        if not result["ok"]:
            print("  ✗ Rechazada por validación:", ", ".join(result["errors"].keys()))
            return self.reply(422, {"ok": False, "error": "invalid", "fields": list(result["errors"].keys())})
        print("  Asunto:", result["subject"])
        print("  Adjuntos: %d foto(s) JPEG" % result["photos"])
        print("  ── Texto del correo ──")
        print("\n".join("  │ " + line for line in result["text"].split("\n")))
        preview_dir = os.path.join(ROOT, ".dev-preview")
        os.makedirs(preview_dir, exist_ok=True)
        preview = os.path.join(preview_dir, "ultimo-correo.html")
        with open(preview, "w", encoding="utf-8") as f:
            f.write(result["html"])
        print("  ✓ Simulado: no se envió ningún correo. Vista previa HTML: " + preview)
        self.reply(200, {"ok": True, "mock": True})

    def log_message(self, fmt, *args):
        pass  # menos ruido: solo se imprimen los envíos (ver do_POST)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    print("Dodogioo (pruebas) → http://127.0.0.1:%d   |   Ctrl+C para detener" % port)
    http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
