import Gio from 'gi://Gio';
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import St from 'gi://St';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';

const wait = ms => new Promise(resolve => GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => {
    resolve();
    return GLib.SOURCE_REMOVE;
}));

export default class Driver extends Extension {
    enable() {
        this.run().catch(e => console.error('TRAY FAIL ' + e));
    }
    disable() {}
    async run() {
        const tray = Main.extensionManager.lookup('taskbar-tray@sander.local').stateObj;
        const steamRole = 'appindicator-:1.42@/org/ayatana/NotificationItem/steam';
        const indicator = new PanelMenu.Button(0.5, steamRole);
        indicator.add_child(new St.Label({text: 'x'}));
        let actions = 0;
        const action = indicator.menu.addAction('Test action', () => actions++);
        const control = new PanelMenu.Button(0.5, 'Click Current');
        const deviceIcon = new St.Icon({style_class: 'system-status-icon', icon_name: 'media-eject-symbolic'});
        const content = new St.BoxLayout();
        const percentage = new St.Label({text: '85%'});
        content.add_child(deviceIcon);
        content.add_child(percentage);
        control.add_child(content);
        for (let i = 0; i < 6; i++) {
            const extra = new PanelMenu.Button(0.5, 'Fixture');
            extra.add_child(new St.Label({text: 'x'}));
            Main.panel.addToStatusArea('appindicator-fixture-' + i, extra);
        }
        Main.panel.addToStatusArea('test-system', control);
        Main.panel.addToStatusArea(steamRole, indicator);
        await wait(2400);
        if (tray.settings.get_value('catalog').deepUnpack()['app:steam'] !== 'Steam')
            throw Error('Steam displayed with its bus address');
        if (tray.order[0] !== 'steam' || tray.settings.get_value('placement').deepUnpack()['app:steam'] !== true)
            throw Error('version 3 placement or order failed to migrate');
        const pointer = Clutter.get_default_backend().get_default_seat()
            .create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE);
        const move = (x, y) => pointer.notify_absolute_motion(GLib.get_monotonic_time(), x, y);
        const click = async (button = 1) => {
            pointer.notify_button(GLib.get_monotonic_time(), button, 1);
            await wait(50);
            pointer.notify_button(GLib.get_monotonic_time(), button, 0);
            await wait(300);
        };
        const center = actor => {
            const [x, y] = actor.get_transformed_position();
            move(x + actor.width / 2, y + actor.height / 2);
        };
        if (control.container.get_parent() !== Main.panel._rightBox)
            throw Error('system item moved by default');
        const setPlacement = values => tray.settings.set_value('placement', new GLib.Variant('a{sb}', values));
        setPlacement({'panel:test-system': true});
        await wait(200);
        if (control.container.get_parent() === Main.panel._rightBox)
            throw Error('opted-in system item stayed in panel');
        center(tray.button);
        await wait(100);
        await click();
        for (const value of ['85%', '100%']) {
            percentage.text = value;
            await wait(80);
            const cells = tray.visible.map(entry => entry.cell);
            if (cells.some(cell => Math.abs(cell.width - cells[0].width) > 1) ||
                Math.abs(cells[0].get_transformed_position()[0] - cells[5].get_transformed_position()[0]) > 1)
                throw Error('wide indicator disrupted grid columns');
            const [cx] = tray.items.get(control).cell.get_transformed_position();
            const [lx] = percentage.get_transformed_position();
            if (lx < cx || lx + percentage.width > cx + tray.items.get(control).cell.width)
                throw Error('percentage overflows its cell');
        }
        const scale = St.ThemeContext.get_for_stage(global.stage).scale_factor;
        if (deviceIcon.get_theme_node().get_length('icon-size') > 24 * scale || deviceIcon.height > 40 * scale)
            throw Error('oversized system icon');
        center(tray.button);
        await click();
        setPlacement({});
        await wait(200);
        if (control.container.get_parent() !== Main.panel._rightBox)
            throw Error('system item did not return');
        move(512, 350);
        await wait(150);
        center(tray.button);
        await wait(600);
        if (tray.tip.visible)
            throw Error('tooltip appeared too soon');
        await wait(650);
        if (!tray.tip.visible || tray.tip.text !== (GLib.getenv('TRAY_EXPECT_TIP') || 'Show hidden icons'))
            throw Error('tooltip missing or wrong language');

        await click();
        if (!tray.popup.visible)
            throw Error('button failed to open tray');
        // Inspect the primary events received by the existing actor after replay.
        const sample = tray.visible.find(item => item.role === 'appindicator-fixture-0');
        const presses = [];
        sample.icon.connect('button-press-event', (_actor, event) => {
            presses.push(event.get_time());
            return Clutter.EVENT_STOP;
        });
        center(sample.icon);
        await wait(80);
        const primary = down => pointer.notify_button(GLib.get_monotonic_time(), 1, down ? 1 : 0);
        primary(true);
        await wait(25);
        primary(false);
        await wait(30);
        primary(true);
        await wait(25);
        primary(false);
        await wait(80);
        if (presses.length !== 2 || presses[1] <= presses[0] ||
            presses[1] - presses[0] > Clutter.Settings.get_default().double_click_time)
            throw Error('double click did not reach the original actor with native timing');
        const destination = tray.visible.find(item => item.role === 'appindicator-fixture-1');
        const targetIndex = tray.visible.indexOf(destination);
        primary(true);
        await wait(100);
        center(destination.icon);
        await wait(100);
        primary(false);
        await wait(100);
        if (presses.length !== 2 || tray.visible.indexOf(sample) !== targetIndex)
            throw Error('mouse drag activated the source or failed to reorder');
        const [gx, gy] = tray.grid.get_transformed_position();
        move(gx + 2, gy + 2);
        await wait(100);
        await click(3);
        if (!tray.popup.visible)
            throw Error('popup padding dismissed tray');
        center(indicator);
        await wait(100);
        await click();
        if (!indicator.menu.isOpen)
            throw Error('indicator menu failed to open');
        center(action);
        await wait(100);
        await click();
        if (actions !== 1)
            throw Error('child menu action failed');
        center(tray.button);
        await wait(100);
        await click();
        if (tray.popup.visible)
            throw Error('button failed to close tray');
        await click();
        move(512, 350);
        await wait(100);
        await click(3);
        const leaked = GLib.file_test(GLib.get_user_runtime_dir() + '/clicked', GLib.FileTest.EXISTS);
        if (tray.popup.visible || leaked)
            throw Error('after outside right click: tray visible=' + tray.popup.visible + ', client received press=' + leaked);
        center(tray.button);
        await wait(80);
        await click();
        center(indicator);
        await wait(80);
        await click();
        if (!indicator.menu.isOpen)
            throw Error('nested menu failed to reopen');
        move(512, 350);
        await wait(80);
        await click();
        if (indicator.menu.isOpen || tray.popup.visible)
            throw Error('click outside nested menu left tray open');
        setPlacement({'app:steam': false});
        await wait(250);
        if (indicator.container.get_parent() !== Main.panel._rightBox)
            throw Error('could not return application to panel');
        setPlacement({'panel:test-system': true});
        await wait(300);
        if (GLib.getenv('TRAY_TEST_CLIPBOARD_EXTENSION')) {
            const clip = Main.panel.statusArea.clipboardIndicator;
            if (!clip)
                throw Error('Clipboard Indicator unavailable');
            setPlacement({'panel:clipboardIndicator': true, 'panel:test-system': true});
            await wait(250);
            for (const fromGrid of [false, true]) {
                if (fromGrid) {
                    center(tray.button);
                    await wait(100);
                    await click();
                    center(clip);
                    await wait(100);
                    await click();
                } else {
                    clip.menu.open();
                    await wait(350);
                }
                const anchor = fromGrid ? tray.items.get(clip).cell : tray.button;
                const [ax, ay] = anchor.get_transformed_position();
                const [mx, my] = clip.menu.actor.get_transformed_position();
                const [mw, mh] = clip.menu.actor.get_transformed_size();
                if (!clip.menu.isOpen || ax + anchor.width < mx - 20 || ax > mx + mw + 20 ||
                    Math.min(Math.abs(ay - my - mh), Math.abs(ay + anchor.height - my)) > 50)
                    throw Error('Clipboard Indicator menu misplaced: ' + [fromGrid, ax, ay, mx, my, mw, mh]);
                clip.menu.close();
                tray.close();
                await wait(300);
            }
        }
        const launchFixture = () => {
            const launcher = new Gio.SubprocessLauncher({flags: Gio.SubprocessFlags.NONE});
            launcher.setenv('WAYLAND_DISPLAY', 'wayland-0', true);
            return launcher.spawnv(['/usr/bin/python3', GLib.getenv('TRAY_FIXTURE')]);
        };
        const registered = () => [...tray.items.values()].find(item => item.icon._indicator?.id === 'tray-restart-test');
        const until = async condition => {
            for (let i = 0; i < 100; i++) {
                if (condition()) return;
                await wait(50);
            }
            throw Error('timed out waiting for restarted indicator');
        };
        let fixture = launchFixture();
        try {
            await until(registered);
            const first = registered();
            tray.reorder(first, tray.visible[0]);
            const index = tray.visible.indexOf(first);
            const bus = first.icon._indicator.busName;
            fixture.force_exit();
            await until(() => !registered());
            fixture = launchFixture();
            await until(registered);
            if (registered().icon._indicator.busName === bus || tray.visible.indexOf(registered()) !== index)
                throw Error('restart mismatch ' + JSON.stringify([bus, registered().icon._indicator.busName, index, tray.visible.indexOf(registered()), first.key, registered().key, tray.order]));
            setPlacement({[registered().preference]: false, 'panel:test-system': true});
            await until(() => tray.panelSlots.has(registered().key));
            const panelSlot = tray.panelSlots.get(registered().key);
            fixture.force_exit();
            await until(() => !registered());
            fixture = launchFixture();
            await until(registered);
            if (panelSlot.get_next_sibling() !== registered().container || registered().container.get_parent() !== Main.panel._rightBox)
                throw Error('panel placement lost when application restarted');
        } finally {
            fixture.force_exit();
        }
        control.menu.addAction('Temporary action', () => {});
        control.menu.open();
        await wait(300);
        const [menuX, menuY] = control.menu.actor.get_transformed_position();
        if (menuX < 1 && menuY < 1)
            throw Error('hidden indicator menu at desktop origin');
        control.menu.close();
        await wait(300);
        center(tray.button);
        await wait(80);
        await click(3);
        for (let i = 0; i < 40; i++) {
            await wait(100);
            if (global.get_window_actors().some(a => a.meta_window.title?.includes('Taskbar Tray'))) {
                let rebuilds = 0;
                const monitor = tray.grid.connect('child-added', () => rebuilds++);
                const start = GLib.get_monotonic_time();
                for (let i = 0; i < 200; i++)
                    tray.layout();
                const elapsed = GLib.get_monotonic_time() - start;
                tray.grid.disconnect(monitor);
                if (rebuilds)
                    throw Error('unchanged layout unnecessarily rebuilt the grid');
                console.log('TRAY layout: ' + tray.visible.length + ' items, ' + elapsed +
                    ' microseconds for 200 unchanged layouts');
                tray.disable();
                if (indicator.container.get_parent() !== Main.panel._rightBox ||
                    control.container.get_parent() !== Main.panel._rightBox)
                    throw Error('disabling did not return the original panel actors');
                tray.enable();
                console.log('TRAY PASS');
                return;
            }
        }
        throw Error('preferences window did not open');

    }
}
