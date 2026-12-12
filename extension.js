// SPDX-License-Identifier: GPL-2.0-or-later
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import St from 'gi://St';
import {Extension, gettext as _} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import {BoxPointer, PopupAnimation} from 'resource:///org/gnome/shell/ui/boxpointer.js';


const COLUMNS = 5;

function displayName({icon, role, app}) {
    if (!app) {
        const extension = role && Main.extensionManager.lookup(role);
        const label = extension?.metadata.name || icon.accessible_name || icon.name || role || icon.constructor.name;
        return label.replace(/([a-z])([A-Z])/g, '$1 $2');
    }

    const indicator = icon._indicator;
    const legacy = icon.icon;
    const desktopName = indicator?._appInfo?.get_display_name() ||
        (legacy?.pid && Shell.WindowTracker.get_default().get_app_from_pid(legacy.pid)?.get_name());
    const pathName = role.match(/\/NotificationItem\/([^/]+)$/)?.[1];
    const candidates = [desktopName, indicator?.title, legacy?.title, indicator?.id,
        icon.accessible_name, legacy?.wm_class, pathName, indicator?.icon?.name];
    for (const value of candidates) {
        if (typeof value !== 'string' || !value.trim() ||
            /appindicator-|StatusNotifierItem|^:[0-9]|^AppRun(?:\.wrapped)?$|[/@]/i.test(value))
            continue;
        const label = value.trim().replace(/[_-]status[_-]icon(?:[_-]\d+)?$/i, '')
            .replace(/[-_]+/g, ' ');
        return label.charAt(0).toLocaleUpperCase() + label.slice(1);
    }
    return _('Application indicator');
}

export default class TaskbarTray extends Extension {
    enable() {
        this.settings = this.getSettings();
        this.order = this.settings.get_strv('order');
        this.previousCatalog = this.settings.get_value('catalog').deepUnpack();
        this.providers = new Map();
        this.items = new Map();
        this.panelSlots = new Map();
        this.menuActors = new WeakSet();
        this.signals = [];
        this.visible = [];
        this.button = new PanelMenu.Button(0.5, _('Show hidden icons'), true);
        this.arrow = new St.Icon({style_class: 'system-status-icon', icon_name: 'pan-up-symbolic'});
        this.button.add_child(this.arrow);
        Main.panel.addToStatusArea(this.uuid, this.button, 0, 'right');

        const layout = new Clutter.GridLayout({column_homogeneous: true, row_homogeneous: true});
        this.grid = new St.Widget({layout_manager: layout, style_class: 'popup-menu-content taskbar-tray-grid'});
        this.popup = new BoxPointer(St.Side.BOTTOM, {child: this.grid});
        this.popup.add_style_class_name('popup-menu-boxpointer');
        this.popup.reactive = true;
        this.popup.hide();
        Main.layoutManager.addChrome(this.popup);
        this.tip = new St.Label({style_class: 'dash-label', text: _('Show hidden icons'), visible: false});
        Main.layoutManager.addChrome(this.tip);

        this.watch(this.button, 'button-press-event', (_button, event) => {
            if (event.get_button() === Clutter.BUTTON_SECONDARY) {
                this.showPreferences();
                return Clutter.EVENT_STOP;
            }
            if (event.get_button() !== Clutter.BUTTON_PRIMARY)
                return Clutter.EVENT_PROPAGATE;
            if (this.grab)
                this.close();
            else {
                this.hideTip();
                this.popup.setPosition(this.button, 0.5);
                this.popup.remove_all_transitions();
                this.popup.open(PopupAnimation.FULL);
                this.grab = Main.pushModal(this.popup, {actionMode: Shell.ActionMode.POPUP});
                this.arrow.icon_name = 'pan-down-symbolic';
            }
            return Clutter.EVENT_STOP;
        });
        this.watch(this.button, 'notify::hover', () => {
            this.hideTip();
            if (this.button.hover && !this.popup.visible) {
                this.tipTimer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1000, () => {
                    this.tipTimer = 0;
                    const [x, y] = this.button.get_transformed_position();
                    const monitor = Main.layoutManager.findMonitorForActor(this.button);
                    this.tip.opacity = 0;
                    this.tip.show();
                    this.tip.ease({opacity: 255, duration: 140, mode: Clutter.AnimationMode.EASE_OUT_QUAD});
                    const centered = x + (this.button.width - this.tip.width) / 2;
                    const rightLimit = monitor.x + monitor.width - this.tip.width;
                    const above = y - this.tip.height - 6;
                    this.tip.set_position(
                        Math.max(monitor.x, Math.min(centered, rightLimit)),
                        above >= monitor.y ? above : y + this.button.height + 6);
                    return GLib.SOURCE_REMOVE;
                });
            }
        });
        this.watch(this.button, 'notify::mapped', () => {
            if (!this.button.mapped)
                this.close();
        });
        this.watch(Main.overview, 'showing', () => this.close());
        this.watch(this.popup, 'captured-event', (_stage, event) => this.capture(event));
        this.boxes = [Main.panel._leftBox, Main.panel._centerBox, Main.panel._rightBox];
        for (const box of this.boxes) {
            this.watch(box, 'child-added', () => this.queueSync());
            this.watch(box, 'child-removed', () => this.queueSync());
        }
        this.watch(this.settings, 'changed::placement', () => this.queueSync());
        this.sync();
    }

    showPreferences() {
        this.close();
        this.openPreferences();
    }

    watch(object, signal, handler) {
        this.signals.push([object, object.connect(signal, handler)]);
    }

    queueSync() {
        if (this.idle)
            return;
        this.idle = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            this.idle = 0;
            this.sync();
            return GLib.SOURCE_REMOVE;
        });
    }

    sync() {
        const right = Main.panel._rightBox;
        const placement = this.settings.get_value('placement').deepUnpack();
        const registered = new Map();
        for (const [role, icon] of Object.entries(Main.panel.statusArea)) {
            if (icon?.container)
                registered.set(icon.container, {role, icon});
        }
        const slots = new Set([...this.items.values()].map(item => item.slot));
        for (const slot of this.panelSlots.values())
            slots.add(slot);
        const seen = new Set();
        for (const box of this.boxes) {
            for (const container of box.get_children()) {
                if (container === this.button.container || slots.has(container))
                    continue;
                const entry = registered.get(container);
                const role = entry?.role;
                const app = role?.startsWith('appindicator-') ?? false;
                if (!app && box !== right)
                    continue;
                const icon = entry?.icon ?? container;
                let item = this.items.get(icon);
                if (!item) {
                    // The provider inserts the panel actor before its asynchronous SNI properties arrive.
                    if (app && icon._indicator) {
                        this.watchProvider(icon._indicator);
                        if (!icon._indicator.id)
                            continue;
                    }
                    const pathId = app && role.match(/\/NotificationItem\/([^/]+)$/)?.[1];
                    const id = app ? icon._indicator?.id || icon.icon?.wm_class || pathId || role
                        : role || icon.name || icon.constructor.name;
                    const preference = (app ? 'app:' : 'panel:') + id;
                    const keyBase = app ? id : preference;
                    // The provider may keep a disconnected SNI actor alive briefly after process exit.
                    const keys = new Set([...this.items.values()]
                        .filter(current => !current.app || current.icon._indicator?.hasNameOwner !== false)
                        .map(current => current.key));
                    let key = keyBase;
                    for (let instance = 2; keys.has(key); instance++)
                        key = `${keyBase}#${instance}`;
                    item = {icon, container, preference: app ? preference : key, role, key, app};
                    if (app)
                        this.migrateIdentity(item, placement);
                    this.items.set(icon, item);
                    item.destroy = icon.connect('destroy', () => {
                        this.items.delete(icon);
                        this.cancelGesture();
                        item.slot?.destroy();
                        item.cell?.destroy();
                        this.queueSync();
                    });
                    icon.connectObject('notify::accessible-name', () => this.queueSync(), this.popup);
                    item.visible = icon.connect('notify::visible', () => this.queueSync());
                    if (container !== icon)
                        item.containerVisible = container.connect('notify::visible', () => this.queueSync());
                }
                seen.add(item);
                if (placement[item.preference] ?? item.app) {
                    this.panelSlots.get(item.key)?.destroy();
                    this.panelSlots.delete(item.key);
                    item.slot?.destroy();
                    item.slot = new St.Widget({visible: false});
                    box.insert_child_below(item.slot, container);
                    box.remove_child(container);
                    item.cell ??= new St.Bin({
                        style_class: 'taskbar-tray-cell', reactive: true, track_hover: true,
                    });
                    item.panelAlign = container.x_align;
                    container.x_align = Clutter.ActorAlign.CENTER;
                    item.cell.child = container;
                } else if (app && icon._indicator?.hasNameOwner !== false) {
                    let slot = this.panelSlots.get(item.key);
                    if (!slot || slot.get_parent() !== box) {
                        slot?.destroy();
                        slot = new St.Widget({visible: false});
                        box.insert_child_below(slot, container);
                        this.panelSlots.set(item.key, slot);
                    } else if (slot.get_next_sibling() !== container) {
                        box.set_child_above_sibling(container, slot);
                    }
                }
            }
        }
        for (const item of this.items.values()) {
            if (item.cell && !(placement[item.preference] ?? item.app)) {
                this.restore(item);
            } else if (!seen.has(item) && !item.cell) {
                this.forget(item);
            }
        }
        for (const item of this.items.values()) {
            const actor = item.icon.menu?.actor;
            if (!item.cell || !actor || this.menuActors.has(actor))
                continue;
            this.menuActors.add(actor);
            const menu = item.icon.menu;
            if (menu._boxPointer) {
                menu.connectObject('open-state-changed', (_menu, open) => {
                    if (!open || !item.cell || !this.button.mapped)
                        return;
                    // A shortcut may open a menu while its original panel button is unmapped.
                    const anchor = item.cell.mapped ? item.cell : this.button;
                    if (menu.sourceActor === item.icon || !menu.sourceActor?.mapped)
                        menu._boxPointer.setPosition(anchor, 0.5);
                }, this.popup);
            }
            actor.connectObject('captured-event', (_actor, event) => {
                if (!this.grab || event.type() !== Clutter.EventType.BUTTON_PRESS)
                    return Clutter.EVENT_PROPAGATE;
                const picked = global.stage.get_actor_at_pos(Clutter.PickMode.REACTIVE, ...event.get_coords());
                if (picked && !actor.contains(picked) && !this.popup.contains(picked)) {
                    if (event.get_button() === Clutter.BUTTON_SECONDARY && this.button.contains(picked))
                        this.showPreferences();
                    else
                        this.close();
                    return Clutter.EVENT_STOP;
                }
                return Clutter.EVENT_PROPAGATE;
            }, this.popup);
        }
        const catalog = Object.fromEntries([...this.items.values()].map(i => [i.preference, displayName(i)]));
        const snapshot = new GLib.Variant('a{ss}', catalog);
        if (!snapshot.equal(this.settings.get_value('catalog')))
            this.settings.set_value('catalog', snapshot);
        const updatedPlacement = new GLib.Variant('a{sb}', placement);
        if (!updatedPlacement.equal(this.settings.get_value('placement')))
            this.settings.set_value('placement', updatedPlacement);
        this.layout();
        const known = new Set(this.order);
        const added = this.visible.map(item => item.key).filter(key => !known.has(key));
        if (added.length) {
            this.order.push(...added);
            this.settings.set_strv('order', this.order);
        }
    }

    watchProvider(provider) {
        if (this.providers.has(provider))
            return;
        // AppIndicator removes its own signal handlers immediately after emitting destroy.
        const ids = [
            provider.connect('ready', () => this.queueSync()),
            provider.connect('name-owner-changed', () => this.queueSync()),
            provider.connect('destroy', () => this.providers.delete(provider)),
        ];
        this.providers.set(provider, ids);
    }

    migrateIdentity(item, placement) {
        const prefix = 'app:appindicator-';
        const name = displayName(item);
        const matches = Object.entries(this.previousCatalog).filter(([key, label]) =>
            key.startsWith(prefix) && label === name && label !== _('Application indicator'));
        const aliases = new Set();
        if (this.previousCatalog['app:' + item.role] || item.role.includes('/NotificationItem/'))
            aliases.add(item.role);
        if (matches.length === 1)
            aliases.add(matches[0][0].slice(4));
        for (const alias of aliases) {
            const old = 'app:' + alias;
            const priorName = this.previousCatalog[old];
            if (old === item.preference || (priorName && priorName !== name && priorName !== alias))
                continue;
            if (Object.hasOwn(placement, old)) {
                placement[item.preference] ??= placement[old];
                delete placement[old];
            }
            if (this.order.includes(alias) && alias !== item.key) {
                this.order = this.order.includes(item.key)
                    ? this.order.filter(key => key !== alias)
                    : this.order.map(key => key === alias ? item.key : key);
                this.settings.set_strv('order', this.order);
            }
        }
    }

    restore(item) {
        if (!item.cell)
            return;
        this.cancelGesture();
        item.icon.menu?.close();
        if (item.container.get_parent() === item.cell) {
            item.cell.child = null;
            item.container.x_align = item.panelAlign;
            const box = item.slot.get_parent();
            if (box)
                box.insert_child_above(item.container, item.slot);
            else
                Main.panel._rightBox.add_child(item.container);
        }
        item.slot.destroy();
        item.cell.destroy();
        item.slot = item.cell = null;
    }

    forget(item) {
        item.icon.disconnect(item.destroy);
        item.icon.disconnect(item.visible);
        if (item.containerVisible)
            item.container.disconnect(item.containerVisible);
        this.items.delete(item.icon);
    }

    layout() {
        const ranks = new Map(this.order.map((key, index) => [key, index]));
        const visible = [...this.items.values()].filter(item => item.cell && item.icon.visible && item.container.visible &&
            (!item.app || item.icon._indicator?.hasNameOwner !== false))
            .sort((a, b) => (ranks.get(a.key) ?? Infinity) - (ranks.get(b.key) ?? Infinity));
        if (visible.length !== this.visible.length || visible.some((item, i) => item !== this.visible[i]) ||
            visible.some(item => item.cell.get_parent() !== this.grid)) {
            this.grid.remove_all_children();
            visible.forEach(({cell}, i) => {
                this.grid.layout_manager.attach(cell, i % COLUMNS, Math.floor(i / COLUMNS), 1, 1);
            });
        }
        this.visible = visible;
        if (!this.visible.length)
            this.close();
        this.button.container.visible = this.visible.length > 0;
    }

    hideTip() {
        if (this.tipTimer)
            GLib.Source.remove(this.tipTimer);
        this.tipTimer = 0;
        this.tip.remove_all_transitions();
        this.tip.hide();
    }

    close() {
        this.hideTip();
        this.cancelGesture();
        if (this.grab) {
            for (const {icon} of this.visible)
                icon.menu?.close();
            Main.popModal(this.grab);
            this.grab = null;
            this.popup.close(PopupAnimation.FADE);
        }
        this.arrow.icon_name = 'pan-up-symbolic';
    }

    cancelGesture() {
        if (this.gesture) {
            this.gesture.target?.cell.remove_style_pseudo_class('drop');
            this.gesture.item.cell.opacity = 255;
            this.gesture = null;
        }
    }

    capture(event) {
        if (!this.grab)
            return Clutter.EVENT_PROPAGATE;
        const type = event.type();
        if (![Clutter.EventType.BUTTON_PRESS, Clutter.EventType.BUTTON_RELEASE,
            Clutter.EventType.MOTION].includes(type))
            return Clutter.EVENT_PROPAGATE;
        if (type === Clutter.EventType.MOTION && !this.gesture)
            return Clutter.EVENT_PROPAGATE;
        const [x, y] = event.get_coords();
        const actor = global.stage.get_actor_at_pos(Clutter.PickMode.REACTIVE, x, y);
        if (type === Clutter.EventType.BUTTON_PRESS && event.get_button() === Clutter.BUTTON_SECONDARY &&
            actor && this.button.contains(actor)) {
            this.showPreferences();
            return Clutter.EVENT_STOP;
        }
        const hit = actor && this.visible.find(({cell}) => cell.contains(actor));
        if (type === Clutter.EventType.BUTTON_PRESS) {
            if (hit && event.get_button() === Clutter.BUTTON_PRIMARY) {
                // Zorin activates on press. Wait for release to distinguish a click from a drag.
                this.cancelGesture();
                this.gesture = {item: hit, press: event.copy(), source: actor, x, y};
                return Clutter.EVENT_STOP;
            }
            if (actor && !this.popup.contains(actor) && !this.visible.some(({icon}) => icon.menu?.actor?.contains(actor))) {
                this.close();
                return Clutter.EVENT_STOP;
            }
        }
        const gesture = this.gesture;
        if (!gesture)
            return Clutter.EVENT_PROPAGATE;
        if (type === Clutter.EventType.MOTION) {
            const threshold = Clutter.Settings.get_default().dnd_drag_threshold;
            if (!gesture.dragging && Math.hypot(x - gesture.x, y - gesture.y) >= threshold) {
                gesture.dragging = true;
                gesture.item.cell.opacity = 145;
            }
            if (gesture.dragging && gesture.target !== hit) {
                gesture.target?.cell.remove_style_pseudo_class('drop');
                gesture.target = hit;
                hit?.cell.add_style_pseudo_class('drop');
            }
        } else if (type === Clutter.EventType.BUTTON_RELEASE && event.get_button() === Clutter.BUTTON_PRIMARY) {
            this.cancelGesture();
            if (gesture.dragging && hit && hit !== gesture.item) {
                this.reorder(gesture.item, hit);
            } else if (!gesture.dragging && hit === gesture.item) {
                // Replay through the original actor, including the press timestamp used for double clicks.
                for (const original of [gesture.press, event]) {
                    if (!this.items.has(hit.icon))
                        break;
                    let source = hit.icon.contains(gesture.source) ? gesture.source : hit.icon;
                    while (source) {
                        if (source.event(original, false) || source === hit.icon || !this.items.has(hit.icon))
                            break;
                        source = source.get_parent();
                    }
                }
            }
            return Clutter.EVENT_STOP;
        }
        return Clutter.EVENT_PROPAGATE;
    }

    reorder(item, target) {
        const order = [...new Set([...this.order, ...this.visible.map(entry => entry.key)])];
        const from = order.indexOf(item.key);
        const to = order.indexOf(target.key);
        order.splice(from, 1);
        order.splice(to, 0, item.key);
        this.settings.set_strv('order', order);
        this.order = order;
        this.layout();
    }

    disable() {
        for (const [provider, ids] of this.providers) {
            for (const id of ids)
                provider.disconnect(id);
        }
        this.providers.clear();
        for (const [object, signal] of this.signals)
            object.disconnect(signal);
        if (this.idle)
            GLib.Source.remove(this.idle);
        this.idle = 0;
        this.close();
        for (const item of this.items.values()) {
            this.restore(item);
            this.forget(item);
        }
        for (const slot of this.panelSlots.values())
            slot.destroy();
        this.panelSlots.clear();
        this.tip.destroy();
        this.popup.destroy();
        this.button.destroy();
        this.visible = this.boxes = this.signals = this.settings = null;
    }
}
