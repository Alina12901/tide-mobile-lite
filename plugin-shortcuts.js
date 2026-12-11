const nativeEntries = new Set([
    'ai-config-button', 'sys-settings-button', 'advanced-formatting-button', 'WI-SP-button',
    'user-settings-button', 'backgrounds-button', 'extensions-settings-button',
    'persona-management-button', 'rightNavHolder',
]);
const controlSelector = 'button, a[href], [role="button"], .drawer-toggle, .drawer-icon';

export function findPluginShortcuts() {
    const controls = new Map();
    const ambiguous = new Set();
    for (const toolbar of document.querySelectorAll('#top-settings-holder, #top-bar')) {
        for (const entry of toolbar.children) {
            if (nativeEntries.has(entry.id) || entry.matches('[hidden], [aria-hidden="true"], .displayNone')) continue;
            const candidates = entry.matches(controlSelector) ? [entry] : entry.querySelectorAll(controlSelector);
            for (const button of candidates) {
                if (button.closest('.drawer-content, [hidden], [aria-hidden="true"]:not(.drawer-icon), .displayNone')) continue;
                if (button.closest(controlSelector) !== button || button.parentElement?.closest(controlSelector)) continue;
                if (button.matches(':disabled, [aria-disabled="true"]') || getComputedStyle(button).display === 'none') continue;
                const names = [button, button.querySelector('[title], [aria-label]'), entry].filter(Boolean);
                const label = (names.map(node => node.getAttribute('aria-label')?.trim() || node.title?.trim())
                    .find(Boolean) || button.textContent.trim()).replace(/\s+/g, ' ').slice(0, 100);
                if (!label) continue;
                const id = button.id || (button.parentElement === entry && button.matches('.drawer-toggle') ? entry.id : '');
                const key = id ? `id:${id}` : `label:${toolbar.id}:${label}`;
                if (controls.has(key)) ambiguous.add(key);
                controls.set(key, { key, label, button, drawer: button.closest('.drawer') });
            }
        }
    }
    for (const key of ambiguous) controls.delete(key);
    return controls;
}
