import os
from pathlib import Path

import gi
gi.require_version("Gtk", "3.0")
from gi.repository import Gtk

window = Gtk.Window(title="Tray input test")
surface = Gtk.EventBox()
surface.connect("button-press-event", lambda *_: Path(os.environ["XDG_RUNTIME_DIR"], "clicked").touch())
window.add(surface)
window.maximize()
window.show_all()
Gtk.main()
