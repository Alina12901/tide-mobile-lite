const nativeEntries = new Set([
    'ai-config-button', 'sys-settings-button', 'advanced-formatting-button', 'WI-SP-button',
    'user-settings-button', 'backgrounds-button', 'extensions-settings-button',
    'persona-management-button', 'rightNavHolder',
]);
const controlSelector = 'button, a[href], [role="button"], .drawer-toggle, .drawer-icon';

function addSettingsShortcuts(controls, ambiguous) {
    for (const column of document.querySelectorAll('#extensions_settings, #extensions_settings2')) {
        for (const heading of column.querySelectorAll('.inline-drawer > .inline-drawer-toggle')) {
            const drawer = heading.parentElement;
            if (drawer.parentElement.closest('.inline-drawer, #tide-launch-settings')) continue;
            const content = drawer.querySelector(':scope > .inline-drawer-content');
            if (!content) continue;
            let hidden = false;
            for (let node = heading; node !== column; node = node.parentElement) {
                if (node.hidden || node.getAttribute('aria-hidden') === 'true' || getComputedStyle(node).display === 'none') {
                    hidden = true;
                    break;
                }
            }
            if (hidden) continue;

            const title = heading.querySelector('b, strong, h3, h4, [data-i18n]') || heading;
            const text = title.cloneNode(true);
            text.querySelectorAll('button, i, .inline-drawer-icon, [role="status"], .badge').forEach(node => node.remove());
            const label = text.textContent.replace(/\s+/g, ' ').trim().slice(0, 100);
            if (!label) continue;
            const wrapper = drawer.closest('[id]');
            const sectionId = wrapper && wrapper !== column ? wrapper.id : '';
            const identity = heading.id || title.getAttribute('data-i18n') || label;
            const key = `settings:${column.id}:${sectionId}:${identity}`;
            if (controls.has(key)) ambiguous.add(key);
            controls.set(key, {key, label, heading, content});
        }
    }
}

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
    addSettingsShortcuts(controls, ambiguous);
    for (const key of ambiguous) controls.delete(key);
    return controls;
}
