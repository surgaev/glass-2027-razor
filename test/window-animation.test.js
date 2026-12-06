const { test } = require('node:test');
const assert = require('node:assert/strict');
const { setTimeout: delay } = require('node:timers/promises');
const SmoothMovementManager = require('../src/window/smoothMovementManager');

test('closing a window cancels its resize and fade callbacks', async () => {
    const manager = new SmoothMovementManager(new Map());
    const bounds = { x: 0, y: 0, width: 240, height: 100 };
    let closed = false;
    const win = {
        isDestroyed: () => closed,
        getBounds: () => bounds,
        setBounds: () => assert.equal(closed, false),
        getOpacity: () => 1,
        setOpacity: () => assert.equal(closed, false),
    };
    let completions = 0;
    const options = { duration: 25, to: 0, onComplete: () => completions++ };
    manager.animateWindowBounds(win, bounds, options);
    manager.fade(win, options);
    closed = true;
    manager.animateWindowPosition(win, bounds, options);
    await delay(50);
    assert.equal(completions, 0);
    assert.equal(manager.isAnimating, false);
    assert.equal(manager.animationTimers.size, 0);

    closed = false;
    await new Promise(resolve => manager.animateWindowBounds(win, bounds, { duration: 10, onComplete: resolve }));
    assert.equal(manager.isAnimating, false);
});

test('late renderer loads leave closed native windows alone', () => {
    const { EventEmitter } = require('node:events');
    const attach = require('../src/window/applyLiquidGlassOnLoad');
    for (const timing of ['window destroyed', 'renderer destroyed', 'closed', 'open']) {
        const win = new EventEmitter();
        const contents = new EventEmitter();
        win.webContents = contents;
        win.isDestroyed = () => timing === 'window destroyed';
        contents.isDestroyed = () => timing === 'renderer destroyed';
        win.getNativeWindowHandle = () => {
            assert.equal(timing, 'open');
            return 'native';
        };
        let attached = 0;
        attach(win, {
            GlassMaterialVariant: { bubbles: 'bubbles' },
            addView: handle => { assert.equal(handle, 'native'); return 7; },
            unstable_setVariant: (id, variant) => { assert.equal(id, 7); assert.equal(variant, 'bubbles'); attached++; },
        });
        if (timing === 'closed') win.emit('closed');
        contents.emit('did-finish-load');
        contents.emit('did-finish-load');
        assert.equal(attached, timing === 'open' ? 1 : 0);
    }
});
