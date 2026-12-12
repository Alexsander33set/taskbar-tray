"""Check the exact ZIP intended for distribution, without extracting it."""
import gettext
import io
import json
import sys
from zipfile import ZipFile


def check_package(filename):
    domain = "taskbar-tray"
    schema = "org.gnome.shell.extensions.taskbar-tray"
    expected = {
        "extension.js", "prefs.js", "metadata.json", "stylesheet.css", "LICENSE",
        f"schemas/{schema}.gschema.xml",
        *(f"locale/{language}/LC_MESSAGES/{domain}.mo" for language in ("en", "pt")),
    }
    with ZipFile(filename) as archive:
        files = [entry.filename for entry in archive.infolist() if not entry.is_dir()]
        if set(files) != expected or len(files) != len(expected):
            raise ValueError(f"Unexpected package contents: {files}")
        metadata = json.loads(archive.read("metadata.json"))
        assert metadata["shell-version"] == ["46"]
        assert metadata["settings-schema"] == schema
        assert metadata["gettext-domain"] == domain
        assert metadata.get("session-modes", ["user"]) == ["user"]
        for language, label in (("en", "Tray items"), ("pt", "Itens da bandeja")):
            catalog = archive.read(f"locale/{language}/LC_MESSAGES/{domain}.mo")
            assert gettext.GNUTranslations(io.BytesIO(catalog)).gettext("Tray items") == label


if __name__ == "__main__":
    check_package(sys.argv[1])
    print("Package checks passed")
