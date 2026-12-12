// SPDX-License-Identifier: GPL-2.0-or-later
import Adw from 'gi://Adw';
import GLib from 'gi://GLib';
import {ExtensionPreferences, gettext as _} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export default class TrayPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const page = new Adw.PreferencesPage();
        const group = new Adw.PreferencesGroup({
            title: _('Tray items'),
            description: _('Choose which items appear inside the tray.'),
        });
        window.add(page);
        page.add(group);
        const rows = [];
        const rebuild = () => {
            for (const row of rows.splice(0))
                group.remove(row);
            const placement = settings.get_value('placement').deepUnpack();
            const catalog = settings.get_value('catalog').deepUnpack();
            for (const [key, name] of Object.entries(catalog).sort((a, b) => a[1].localeCompare(b[1]))) {
                const row = new Adw.SwitchRow({
                    title: GLib.markup_escape_text(name, -1),
                    active: placement[key] ?? key.startsWith('app:'),
                });
                row.connect('notify::active', () => {
                    const values = settings.get_value('placement').deepUnpack();
                    values[key] = row.active;
                    settings.set_value('placement', new GLib.Variant('a{sb}', values));
                });
                group.add(row);
                rows.push(row);
            }
        };
        rebuild();
        const changed = settings.connect('changed::catalog', rebuild);
        window.connect('close-request', () => {
            settings.disconnect(changed);
            return false;
        });
    }
}
