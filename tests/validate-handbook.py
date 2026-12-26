from html.parser import HTMLParser
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


class HandbookParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.fragment_links = []
        self.local_assets = []

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        element_id = attributes.get("id")
        href = attributes.get("href", "")
        source = attributes.get("src", "")

        if element_id:
            self.ids.add(element_id)
        if href.startswith("#"):
            self.fragment_links.append(href[1:])
        if source and not source.startswith(("http://", "https://", "data:")):
            self.local_assets.append(source)


def fail(message):
    raise SystemExit(message)


def main():
    index_path = ROOT / "index.html"
    stylesheet_path = ROOT / "styles.css"
    script_path = ROOT / "script.js"

    for path in (index_path, stylesheet_path, script_path):
        if not path.exists():
            fail(f"Missing required file: {path}")

    parser = HandbookParser()
    parser.feed(index_path.read_text(encoding="utf-8"))

    missing_links = sorted(set(parser.fragment_links) - parser.ids)
    if missing_links:
        fail("Missing fragment targets: " + ", ".join(missing_links))

    missing_assets = [
        asset for asset in parser.local_assets
        if not (ROOT / asset).exists()
    ]
    if missing_assets:
        fail("Missing local assets: " + ", ".join(missing_assets))

    css = stylesheet_path.read_text(encoding="utf-8")
    script = script_path.read_text(encoding="utf-8")

    if "fonts.googleapis.com" in index_path.read_text(encoding="utf-8"):
        fail("External Google Fonts dependency found")
    if "IntersectionObserver" not in script:
        fail("Sidebar section tracking is missing")
    if ".code-copy-button" not in css:
        fail("Code copy button styles are missing")
    if css.count("{") != css.count("}"):
        fail("Unbalanced CSS braces")
    index = index_path.read_text(encoding="utf-8")
    if "data-theme" in index or "ctu-handbook-theme" in script:
        fail("Dark mode hooks remain")

    print("Handbook validation passed.")


if __name__ == "__main__":
    main()
