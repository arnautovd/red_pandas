import os
import re
import unittest
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IDS = ["%02d" % i for i in range(1, 11)]
SECTIONS = ["home", "about", "gallery", "facts", "quiz", "bamboo", "join", "credits"]


class Node:
    def __init__(self, tag, attrs, parent):
        self.tag, self.attrs, self.parent = tag, dict(attrs), parent
        self.children, self.text = [], ""

    def classes(self):
        return (self.attrs.get("class") or "").split()

    def walk(self):
        yield self
        for c in self.children:
            yield from c.walk()

    def descendants(self, tag=None):
        return [n for n in self.walk() if n is not self and (tag is None or n.tag == tag)]

    def alltext(self):
        return self.text + "".join(c.alltext() for c in self.children)


VOID = {"meta", "link", "img", "input", "br", "hr", "source", "area", "base", "col", "wbr"}


class P(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("root", [], None)
        self.cur = self.root

    def handle_starttag(self, tag, attrs):
        n = Node(tag, attrs, self.cur)
        self.cur.children.append(n)
        if tag not in VOID:
            self.cur = n

    def handle_startendtag(self, tag, attrs):
        self.cur.children.append(Node(tag, attrs, self.cur))

    def handle_endtag(self, tag):
        c = self.cur
        while c is not None and c.tag != tag:
            c = c.parent
        if c is not None and c.parent is not None:
            self.cur = c.parent

    def handle_data(self, data):
        self.cur.text += data


def read(p):
    with open(os.path.join(ROOT, p), "rb") as f:
        return f.read()


RAW = read("index.html").decode("utf-8")
P_ = P()
P_.feed(RAW)
DOC = P_.root
ALL = list(DOC.walk())


def by_id(i):
    r = [n for n in ALL if n.attrs.get("id") == i]
    assert len(r) == 1, "id %s found %d times" % (i, len(r))
    return r[0]


def sel(tag=None, cls=None, **attrs):
    out = []
    for n in ALL:
        if tag and n.tag != tag:
            continue
        if cls and cls not in n.classes():
            continue
        if any(k.replace("_", "-") not in n.attrs for k in attrs):
            continue
        out.append(n)
    return out


class TestHead(unittest.TestCase):
    def test_html_attrs(self):
        h = sel("html")[0]
        self.assertEqual(h.attrs.get("lang"), "en")
        self.assertEqual(h.attrs.get("data-bs-theme"), "light")

    def test_viewport_title(self):
        self.assertTrue(any(m.attrs.get("name") == "viewport" for m in sel("meta")))
        t = sel("title")[0].alltext()
        self.assertIn("Red Panda", t)

    def test_csp(self):
        m = [x for x in sel("meta") if x.attrs.get("http-equiv", "").lower() == "content-security-policy"]
        self.assertEqual(len(m), 1)
        c = m[0].attrs["content"]
        for d in ["default-src 'self'", "script-src 'self'", "style-src 'self'", "connect-src 'none'",
                  "form-action 'none'", "object-src 'none'", "base-uri 'self'"]:
            self.assertIn(d, c)
        self.assertNotIn("unsafe-inline", c)

    def test_local_assets_referenced(self):
        hrefs = [n.attrs.get("href") for n in sel("link")]
        for a in ["assets/vendor/bootstrap/css/bootstrap.min.css",
                  "assets/vendor/bootstrap-icons/bootstrap-icons.min.css", "assets/css/styles.css"]:
            self.assertIn(a, hrefs)
        srcs = [n.attrs.get("src") for n in sel("script")]
        exp = ["assets/vendor/bootstrap/js/bootstrap.bundle.min.js", "assets/js/panda-core.js", "assets/js/app.js"]
        self.assertEqual([s for s in srcs if s in exp], exp)


class TestSecurity(unittest.TestCase):
    def test_scripts_external(self):
        for s in sel("script"):
            self.assertTrue(s.attrs.get("src"))
            self.assertEqual(s.alltext().strip(), "")

    def test_no_inline_style_or_handlers(self):
        for n in ALL:
            self.assertNotIn("style", n.attrs, n.tag)
            for a in n.attrs:
                self.assertFalse(a.startswith("on"), "%s has %s" % (n.tag, a))
        self.assertNotIn("javascript:", RAW.lower())

    def test_no_external_resources(self):
        for n in ALL:
            for a in ("src", "href"):
                v = n.attrs.get(a, "")
                if v.startswith(("http:", "https:", "//")) and n.tag in ("script", "link", "img"):
                    self.fail("external resource " + v)

    def test_external_links_safe(self):
        for a in sel("a"):
            if a.attrs.get("target") == "_blank":
                rel = a.attrs.get("rel", "").split()
                self.assertIn("noopener", rel)
                self.assertIn("noreferrer", rel)
            if a.attrs.get("href", "").startswith("http"):
                self.assertEqual(a.attrs.get("target"), "_blank", a.attrs["href"])


class TestStructure(unittest.TestCase):
    def test_sections(self):
        for s in SECTIONS:
            by_id(s)

    def test_navbar(self):
        nav = by_id("mainNav")
        self.assertEqual(nav.tag, "nav")
        self.assertIn("navbar", nav.classes())
        self.assertIn("sticky-top", nav.classes())
        self.assertTrue([n for n in nav.walk() if n.attrs.get("data-bs-toggle") == "collapse"])
        hrefs = [a.attrs.get("href") for a in nav.descendants("a")]
        for s in SECTIONS:
            self.assertIn("#" + s, hrefs)
        tt = by_id("themeToggle")
        self.assertEqual(tt.tag, "button")
        self.assertTrue(tt.attrs.get("aria-label"))
        body = sel("body")[0]
        self.assertEqual(body.attrs.get("data-bs-spy"), "scroll")
        self.assertEqual(body.attrs.get("data-bs-target"), "#mainNav")

    def test_navbar_collapses_lg(self):
        nav = by_id("mainNav")
        self.assertTrue(any("navbar-expand-lg" in n.classes() for n in [nav]))
        self.assertTrue(any("navbar-toggler" in n.classes() for n in nav.walk()))

    def test_carousel(self):
        c = by_id("heroCarousel")
        self.assertIn("carousel", c.classes())
        items = [n for n in c.walk() if "carousel-item" in n.classes()]
        self.assertEqual(len(items), 3)
        imgs = [i.descendants("img")[0] for i in items]
        self.assertEqual(imgs[0].attrs.get("fetchpriority"), "high")
        self.assertNotEqual(imgs[0].attrs.get("loading"), "lazy")
        for i in imgs:
            self.assertTrue(i.attrs.get("alt", "").strip())
        self.assertTrue([n for n in c.walk() if n.attrs.get("data-bs-slide-to") is not None])
        self.assertTrue([n for n in c.walk() if n.attrs.get("data-bs-slide") == "prev"])
        self.assertTrue([n for n in c.walk() if n.attrs.get("data-bs-slide") == "next"])

    def test_about(self):
        about = by_id("about")
        counters = [n for n in about.walk() if "stat-counter" in n.classes() and "data-target" in n.attrs]
        self.assertGreaterEqual(len(counters), 4)
        targets = sorted(int(n.attrs["data-target"]) for n in counters)
        for t in (5, 4800, 59, 10000):
            self.assertIn(t, targets)
        self.assertTrue([n for n in about.walk() if n.attrs.get("data-bs-toggle") == "tooltip"])
        self.assertTrue([n for n in about.walk() if n.attrs.get("data-bs-toggle") == "popover"])

    def test_gallery_filters(self):
        f = by_id("galleryFilters")
        vals = [b.attrs.get("data-filter") for b in f.descendants("button")]
        self.assertEqual(vals, ["all", "trees", "portraits", "on-the-move", "snacking"])

    def test_gallery_items(self):
        g = by_id("galleryGrid")
        items = [n for n in g.walk() if "gallery-item" in n.classes()]
        self.assertEqual(len(items), 10)
        self.assertEqual([i.attrs.get("data-id") for i in items], IDS)
        alltags = set()
        for it in items:
            nn = it.attrs["data-id"]
            tags = it.attrs.get("data-tags", "").split()
            self.assertTrue(tags)
            alltags.update(tags)
            imgs = it.descendants("img")
            self.assertEqual(len(imgs), 1)
            im = imgs[0]
            self.assertEqual(im.attrs.get("src"), "assets/img/thumb/%s.jpg" % nn)
            self.assertEqual(im.attrs.get("data-full"), "assets/img/full/%s.jpg" % nn)
            self.assertTrue(im.attrs.get("alt", "").strip())
            self.assertEqual(im.attrs.get("loading"), "lazy")
            self.assertIn("width", im.attrs)
            self.assertIn("height", im.attrs)
            self.assertTrue([n for n in it.walk() if "gallery-open" in n.classes()])
            likes = [n for n in it.walk() if n.tag == "button" and "like-btn" in n.classes()]
            self.assertEqual(len(likes), 1)
            self.assertEqual(likes[0].attrs.get("data-id"), nn)
            self.assertIn(likes[0].attrs.get("aria-pressed"), ("true", "false"))
            self.assertTrue([n for n in likes[0].walk() if "bi-heart" in n.classes() or "bi-heart-fill" in n.classes()])
        self.assertEqual(alltags, {"trees", "portraits", "on-the-move", "snacking"})
        by_id("likeTotal")

    def test_gallery_responsive_columns(self):
        g = by_id("galleryGrid")
        cls = " ".join(g.classes() + [c for it in g.children for c in it.classes()])
        self.assertTrue(re.search(r"row-cols-1|\bcol-12\b", cls), cls)
        self.assertTrue(re.search(r"row-cols-md-2|col-md-6", cls), cls)
        self.assertTrue(re.search(r"row-cols-lg-3|col-lg-4", cls), cls)

    def test_lightbox(self):
        m = by_id("lightboxModal")
        self.assertIn("modal", m.classes())
        ids = {n.attrs.get("id"): n for n in m.walk()}
        for i in ("lightboxImage", "lightboxCaption", "lightboxPrev", "lightboxNext"):
            self.assertIn(i, ids)
        self.assertEqual(ids["lightboxImage"].tag, "img")
        self.assertEqual(ids["lightboxPrev"].tag, "button")
        self.assertEqual(ids["lightboxNext"].tag, "button")

    def test_facts(self):
        a = by_id("factsAccordion")
        self.assertIn("accordion", a.classes())
        self.assertGreaterEqual(len([n for n in a.walk() if "accordion-item" in n.classes()]), 4)
        self.assertEqual(by_id("randomFactBtn").tag, "button")
        self.assertIn("toast", by_id("factToast").classes())
        by_id("factToastBody")

    def test_quiz(self):
        q = by_id("quizCard")
        ids = {n.attrs.get("id"): n for n in q.walk()}
        for i in ("quizProgress", "quizQuestion", "quizOptions", "quizFeedback", "quizNext", "quizResult", "quizRestart"):
            self.assertIn(i, ids)
        bar = [n for n in ids["quizProgress"].walk() if "progress-bar" in n.classes()]
        self.assertEqual(len(bar), 1)
        self.assertEqual(bar[0].attrs.get("role"), "progressbar")
        self.assertIn("aria-valuenow", bar[0].attrs)
        self.assertEqual(ids["quizFeedback"].attrs.get("aria-live"), "polite")
        self.assertEqual(ids["quizNext"].tag, "button")
        self.assertEqual(ids["quizRestart"].tag, "button")

    def test_bamboo(self):
        r = by_id("weightRange")
        self.assertEqual(r.tag, "input")
        self.assertEqual(r.attrs.get("type"), "range")
        self.assertEqual((r.attrs.get("min"), r.attrs.get("max"), r.attrs.get("value")), ("1", "150", "60"))
        self.assertEqual(by_id("weightValue").tag, "output")
        self.assertEqual(by_id("bambooResult").attrs.get("aria-live"), "polite")

    def test_join_form(self):
        f = by_id("joinForm")
        self.assertEqual(f.tag, "form")
        self.assertIn("needs-validation", f.classes())
        self.assertIn("novalidate", f.attrs)
        name, email, agree = by_id("joinName"), by_id("joinEmail"), by_id("joinAgree")
        self.assertIn("required", name.attrs)
        self.assertIn("required", email.attrs)
        self.assertEqual(email.attrs.get("type"), "email")
        self.assertIn("required", agree.attrs)
        self.assertEqual(agree.attrs.get("type"), "checkbox")
        self.assertEqual(by_id("joinFavorite").tag, "select")
        self.assertGreaterEqual(len([n for n in f.walk() if "invalid-feedback" in n.classes()]), 3)
        self.assertTrue([b for b in f.descendants("button") if b.attrs.get("type", "submit") == "submit"])
        self.assertIn("toast", by_id("joinToast").classes())
        self.assertNotIn("action", f.attrs)

    def test_back_to_top(self):
        b = by_id("backToTop")
        self.assertEqual(b.tag, "button")
        self.assertTrue(b.attrs.get("aria-label"))

    def test_images_have_alt(self):
        for im in sel("img"):
            self.assertTrue(im.attrs.get("alt", "").strip(), im.attrs)


class TestCredits(unittest.TestCase):
    def test_rows(self):
        c = by_id("credits")
        self.assertTrue(c.descendants("table"))
        rows = [n for n in c.walk() if n.tag == "tr" and "data-photo" in n.attrs]
        self.assertEqual([r.attrs["data-photo"] for r in rows], IDS)
        for r in rows:
            hrefs = [a.attrs.get("href", "") for a in r.descendants("a")]
            self.assertTrue(any("commons.wikimedia.org" in h for h in hrefs), hrefs)
            self.assertTrue(any(h.startswith("http") and "commons.wikimedia.org" not in h for h in hrefs), hrefs)
            self.assertTrue(r.alltext().strip())


class TestAssets(unittest.TestCase):
    def test_local_refs_exist(self):
        for n in ALL:
            for a in ("src", "href", "data-full"):
                v = n.attrs.get(a)
                if not v or v.startswith(("http:", "https:", "#", "mailto:", "//", "data:")):
                    continue
                self.assertTrue(os.path.isfile(os.path.join(ROOT, v.split("#")[0].split("?")[0])), v)

    def test_photos(self):
        for kind in ("full", "thumb"):
            for i in IDS:
                p = os.path.join(ROOT, "assets/img/%s/%s.jpg" % (kind, i))
                self.assertTrue(os.path.isfile(p), p)
                self.assertGreater(os.path.getsize(p), 10 * 1024, p)
                with open(p, "rb") as f:
                    self.assertEqual(f.read(3), b"\xff\xd8\xff", p)

    def test_vendor(self):
        for p in ("assets/vendor/bootstrap/css/bootstrap.min.css", "assets/vendor/bootstrap/js/bootstrap.bundle.min.js"):
            self.assertIsNotNone(re.search(rb"Bootstrap\s+v5", read(p)), p)
        for p in ("assets/vendor/bootstrap-icons/bootstrap-icons.min.css",
                  "assets/vendor/bootstrap-icons/fonts/bootstrap-icons.woff2",
                  "assets/vendor/bootstrap-icons/fonts/bootstrap-icons.woff"):
            self.assertTrue(os.path.getsize(os.path.join(ROOT, p)) > 1000)

    def test_css_reduced_motion(self):
        self.assertIn("prefers-reduced-motion", read("assets/css/styles.css").decode())

    def test_readme_credits(self):
        r = read("README.md").decode()
        for a in ("Sunuwargr", "H. Zell", "Musicaline", "Rorolinus"):
            self.assertIn(a, r)

    def test_js_no_innerhtml(self):
        src = read("assets/js/app.js").decode()
        src = re.sub(r"/\*.*?\*/", "", src, flags=re.S)
        src = re.sub(r"(?m)^\s*//.*$", "", src)
        self.assertNotIn("innerHTML", src)


class TestRefactor(unittest.TestCase):
    def appsrc(self):
        return read("assets/js/app.js").decode()

    def test_app_no_forbidden_constructs(self):
        src = self.appsrc()
        self.assertNotIn("eval(", src)
        self.assertIsNone(re.search(r"new\s+Function", src))
        self.assertNotIn("function shuffle", src)

    def test_app_uses_core_helpers(self):
        src = self.appsrc()
        for n in ["buildQuiz", "clampNumber", "formatBambooRange", "formatScore",
                  "progressPercent", "parseTags", "nextTheme"]:
            self.assertIn("Core." + n, src)

    def test_app_named_initialisers(self):
        src = self.appsrc()
        for n in ["initTheme", "initBootstrapWidgets", "initCounters", "initGallery",
                  "initFactToast", "initQuiz", "initBambooCalculator", "initJoinForm",
                  "initBackToTop", "safeRun", "CONFIG"]:
            self.assertIn(n, src)

    def test_css_custom_properties(self):
        css = read("assets/css/styles.css").decode()
        self.assertIn("prefers-reduced-motion", css)
        for v, c in [("--panda-btn-bg", "#b03d0c"), ("--panda-btn-hover-bg", "#8f3109"),
                     ("--panda-btn-active-bg", "#7b2a08"), ("--panda-focus-rgb", "193, 68, 14")]:
            self.assertRegex(css, re.escape(v) + r"\s*:\s*" + re.escape(c))
            self.assertIn("var(" + v, css)


if __name__ == "__main__":
    unittest.main()
