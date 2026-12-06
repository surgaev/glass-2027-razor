module.exports = function applyLiquidGlassOnLoad(win, glass) {
    const contents = win.webContents;
    function apply() {
        if (win.isDestroyed() || contents.isDestroyed()) return;
        const id = glass.addView(win.getNativeWindowHandle());
        if (id !== -1) glass.unstable_setVariant(id, glass.GlassMaterialVariant.bubbles);
    }
    contents.once('did-finish-load', apply);
    win.once('closed', () => contents.removeListener('did-finish-load', apply));
};
