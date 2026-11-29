#!/usr/bin/env python3
"""Prépare le site BudgetBlocks pour la mise en ligne (dossier dist/).

Lancé automatiquement par Netlify (voir netlify.toml), ou à la main :
    python3 outils/build.py            (depuis le dossier budgetblocks/)

Étapes :
1. régénère les guides, les pages légales, le sitemap et llms.txt ;
2. copie site/ dans dist/ ;
3. remplace le domaine par défaut par le vrai (variable SITE_URL, sinon URL fournie par Netlify) ;
4. donne une version unique au service worker, pour que l'app hors connexion se mette à jour ;
5. vérifie le résultat : liens internes, ressources externes interdites, scripts en ligne (bloqués par la
   politique de sécurité), données structurées, et signale les mentions « [À compléter ».
Aucune dépendance : Python 3.8 ou plus suffit.
"""
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "site")
DIST = os.path.join(ROOT, "dist")
DEFAULT_SITE = "https://www.budgetblocks.fr"
TEXT_EXT = {".html", ".xml", ".txt", ".webmanifest", ".js", ".css", ".json"}

errors, warnings = [], []


def site_url():
    url = (os.environ.get("SITE_URL") or os.environ.get("URL") or DEFAULT_SITE).strip().rstrip("/")
    if not re.match(r"^https?://[a-z0-9.-]+(:\d+)?$", url, re.I):
        sys.exit(f"Adresse du site invalide : {url!r} (attendu : https://www.exemple.fr)")
    return url


def files(base):
    for d, _, names in os.walk(base):
        for n in sorted(names):
            yield os.path.join(d, n)


class Page(HTMLParser):
    """Relève les liens, les ressources et les scripts d'une page."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.refs, self.inline_js, self.handlers, self.ld, self.ids = [], 0, [], [], set()
        self._ld = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"):
            self.ids.add(a["id"])
        for k, _ in attrs:
            if k.startswith("on"):
                self.handlers.append(f"<{tag} {k}=…>")
        if tag == "a" and a.get("href"):
            self.refs.append(("lien", a["href"]))
        if tag in ("img", "source", "audio", "video") and a.get("src"):
            self.refs.append(("ressource", a["src"]))
        if tag == "link" and a.get("href") and a.get("rel") not in ("canonical", "alternate"):
            self.refs.append(("ressource", a["href"]))
        if tag == "script":
            if a.get("src"):
                self.refs.append(("ressource", a["src"]))
            elif a.get("type") == "application/ld+json":
                self._ld = ""
            else:
                self.inline_js += 1

    def handle_data(self, data):
        if self._ld is not None:
            self._ld += data

    def handle_endtag(self, tag):
        if tag == "script" and self._ld is not None:
            self.ld.append(self._ld)
            self._ld = None


def target(page_path, ref):
    """Chemin du fichier visé par un lien relatif, ou None si le lien sort du site."""
    parts = urlsplit(ref)
    if parts.scheme or parts.netloc:
        return None
    path = unquote(parts.path)
    if not path:
        return page_path  # ancre dans la même page
    base = DIST if path.startswith("/") else os.path.dirname(page_path)
    full = os.path.normpath(os.path.join(base, path.lstrip("/")))
    if path.endswith("/") or os.path.isdir(full):
        full = os.path.join(full, "index.html")
    return full


def check(site):
    pages = {}
    for f in files(DIST):
        if f.endswith(".html"):
            p = Page()
            with open(f, encoding="utf-8") as fh:
                p.feed(fh.read())
            pages[f] = p
    for f, p in pages.items():
        rel = os.path.relpath(f, DIST)
        if p.inline_js:
            errors.append(f"{rel} : {p.inline_js} script(s) en ligne, bloqués par la politique de sécurité (mettez-les dans un fichier .js)")
        if p.handlers:
            errors.append(f"{rel} : attributs d'événement en ligne bloqués ({', '.join(p.handlers[:3])})")
        for blob in p.ld:
            try:
                json.loads(blob)
            except ValueError as e:
                errors.append(f"{rel} : données structurées JSON-LD invalides ({e})")
        for kind, ref in p.refs:
            parts = urlsplit(ref)
            if parts.scheme in ("http", "https") or ref.startswith("//"):
                if kind == "ressource" and not ref.startswith(site):
                    errors.append(f"{rel} : ressource externe interdite {ref} (la politique de sécurité la bloquerait)")
                continue
            if parts.scheme:
                continue
            t = target(f, ref)
            if t and not os.path.exists(t):
                errors.append(f"{rel} : lien cassé → {ref}")
            elif t and parts.fragment and t in pages and parts.fragment not in pages[t].ids and not t.endswith(os.path.join("app", "index.html")):
                errors.append(f"{rel} : ancre introuvable → {ref}")
    for f in files(DIST):
        if os.path.splitext(f)[1] in {".html", ".txt", ".xml"}:
            with open(f, encoding="utf-8") as fh:
                n = fh.read().count("[À compléter")
            if n:
                warnings.append(f"{os.path.relpath(f, DIST)} : {n} mention(s) « [À compléter » à remplir avant l'ouverture au public")
    return len(pages)  # (dans l'app, #parametres, #premium… sont des écrans, pas des ancres)


def main():
    site = site_url()
    # 1. pages générées
    subprocess.run([sys.executable, os.path.join(ROOT, "outils", "generer_guides.py")], check=True)
    # 2. copie
    shutil.rmtree(DIST, ignore_errors=True)
    shutil.copytree(SRC, DIST, ignore=shutil.ignore_patterns(".DS_Store", "Thumbs.db", "*.map"))
    # 3. domaine
    replaced = 0
    for f in files(DIST):
        if os.path.splitext(f)[1] in TEXT_EXT:
            with open(f, encoding="utf-8") as fh:
                s = fh.read()
            if DEFAULT_SITE in s and site != DEFAULT_SITE:
                s = s.replace(DEFAULT_SITE, site)
                replaced += 1
                with open(f, "w", encoding="utf-8") as fh:
                    fh.write(s)
    # 4. version du service worker = empreinte de tous les fichiers publiés
    h = hashlib.sha256()
    for f in files(DIST):
        h.update(os.path.relpath(f, DIST).encode())
        with open(f, "rb") as fh:
            h.update(fh.read())
    version = h.hexdigest()[:12]
    sw = os.path.join(DIST, "app", "sw.js")
    with open(sw, encoding="utf-8") as fh:
        s = fh.read()
    if "'__BUILD__'" not in s:
        errors.append("app/sw.js : repère de version '__BUILD__' introuvable")
    with open(sw, "w", encoding="utf-8") as fh:
        fh.write(s.replace("'__BUILD__'", f"'{version}'", 1))
    # 5. vérifications
    n = check(site)
    print(f"BudgetBlocks : {n} pages, domaine {site} ({replaced} fichiers ajustés), version {version}")
    for w in warnings:
        print("  ⚠️  " + w)
    for e in errors:
        print("  ❌ " + e)
    if errors:
        sys.exit("Construction interrompue : corrigez les erreurs ci-dessus.")
    print("dist/ prêt à être publié.")


if __name__ == "__main__":
    main()
