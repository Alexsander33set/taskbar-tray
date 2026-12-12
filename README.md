# Taskbar Tray

Keep the indicators you use most on the Zorin taskbar and tuck the rest behind a single arrow. Open the tray to reach each app's usual controls, and drag indicators into the order you want.

[Download the latest release](https://github.com/Alexsander33set/taskbar-tray/releases/latest) · [Report an issue](https://github.com/Alexsander33set/taskbar-tray/issues) · [Leia em português](README.pt-BR.md)

![Open Taskbar Tray showing two rows of indicators above the Zorin taskbar](docs/tray-open.png)

## Install

Taskbar Tray is designed and tested for **GNOME Shell 46 on Wayland** with **Zorin Taskbar** and **Zorin AppIndicator**. Keep both Zorin extensions enabled.

1. Download `taskbar-tray@sander.local.shell-extension.zip` from the [latest release](https://github.com/Alexsander33set/taskbar-tray/releases/latest).
2. From the download folder, run:

   ```sh
   gnome-extensions install --force taskbar-tray@sander.local.shell-extension.zip
   ```

3. Sign out and back in, then enable **Taskbar Tray** in the **Extensions** app.

## Use the tray

- Click the arrow to open the tray. Click it again or click outside the tray to close it.
- Use the icons as you would on the taskbar. Indicators keep their original app actions and can display text such as percentages.
- Drag an indicator onto another one to reorder it. The order is saved across sessions.
- Right-click the arrow or open **Extensions → Taskbar Tray → Preferences** to choose which indicators go in the tray. Turn an item on to move it into the tray, or off to keep it on the taskbar.

App indicators supplied by Zorin AppIndicator go into the tray by default. Other panel items stay on the taskbar until you move them in Preferences. The choices reflect what's available in your session, including the clock, system menu and Zorin Connect device indicators when present. If you empty the tray, its arrow disappears and Preferences stays available in the Extensions app.

The interface follows your session language and is available in English and Portuguese. Indicator names, placement and order are stored locally.

## Build and test

Install GNU gettext (`msgfmt`), then run these commands from the repository root:

```sh
gnome-extensions pack --extra-source=LICENSE --podir=po --force .
gnome-extensions install --force taskbar-tray@sander.local.shell-extension.zip
```

Sign out and back in after installing or updating. Disabling Taskbar Tray returns the indicators to the panel.

Run `bash tests/wayland.sh` on GNOME Shell 46 with both Zorin extensions, GNU gettext, Python with GTK 3 bindings, and `libayatana-appindicator3`. The test runs in an isolated Wayland session with a virtual mouse. It covers clicks, double-clicks, drag reordering, outside-click dismissal, indicator menus and app restarts. Touch and touchpad behavior still need validation.

## Support

Include your GNOME Shell and Taskbar Tray versions, the affected indicator and steps to reproduce in your [issue report](https://github.com/Alexsander33set/taskbar-tray/issues/new). Crop any personal notifications or clipboard contents out of screenshots.

[GPL-2.0-or-later](LICENSE)
