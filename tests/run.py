#!/usr/bin/env python3
"""Ejecuta tests/server.test.js: con Node si funciona; si no, con el motor jsc de macOS."""
import os, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEST = os.path.join(ROOT, "tests", "server.test.js")
JSC = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"


def with_node():
    try:
        r = subprocess.run(["node", TEST], capture_output=True, text=True, timeout=60)
    except (OSError, subprocess.TimeoutExpired):
        return None
    if r.returncode != 0 and "dyld" in r.stderr:  # Node instalado pero roto
        return None
    print(r.stdout + r.stderr, end="")
    return r.returncode


def with_jsc():
    if not os.path.exists(JSC):
        print("No hay Node ni jsc disponibles.")
        return 1
    parts = ["var __mods={},__cache={};"
             "function require(n){n=n.replace(/^.*\\//,'').replace(/\\.js$/,'');"
             "if(!__cache[n]){var m={exports:{}};__cache[n]=m;__mods[n](m,m.exports,require);}return __cache[n].exports;}"
             "var process=undefined;"]
    lib = os.path.join(ROOT, "netlify", "functions", "lib")
    for name in ("validate", "email", "process"):
        src = open(os.path.join(lib, name + ".js"), encoding="utf-8").read()
        parts.append("__mods['%s']=function(module,exports,require){%s\n};" % (name, src))
    test = open(TEST, encoding="utf-8").read()
    parts.append("(function(){var module={exports:{}};%s\n})();" % test)
    path = os.path.join(ROOT, "tests", ".jsc-bundle.tmp.js")
    open(path, "w", encoding="utf-8").write("\n".join(parts))
    try:
        r = subprocess.run([JSC, path], capture_output=True, text=True, timeout=60)
    finally:
        os.unlink(path)
    print(r.stdout + r.stderr, end="")
    return 0 if "correctas" in r.stdout and "FALLARON" not in r.stdout else 1


if __name__ == "__main__":
    code = with_node()
    sys.exit(with_jsc() if code is None else code)
