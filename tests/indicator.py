"""A separate process on the test bus, with a stable SNI Id across restarts."""
import ctypes

import gi
gi.require_version("Gtk", "3.0")
from gi.repository import Gtk

lib = ctypes.CDLL("libayatana-appindicator3.so.1")
lib.app_indicator_new.argtypes = [ctypes.c_char_p, ctypes.c_char_p, ctypes.c_int]
lib.app_indicator_new.restype = ctypes.c_void_p
lib.app_indicator_set_menu.argtypes = [ctypes.c_void_p, ctypes.c_void_p]
lib.app_indicator_set_status.argtypes = [ctypes.c_void_p, ctypes.c_int]
indicator = lib.app_indicator_new(b"tray-restart-test", b"folder", 0)
menu = Gtk.Menu()
menu.append(Gtk.MenuItem(label="Test"))
menu.show_all()
lib.app_indicator_set_menu(indicator, hash(menu))
lib.app_indicator_set_status(indicator, 1)
Gtk.main()
