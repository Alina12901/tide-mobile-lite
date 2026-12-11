// Full-screen reading only toggles layout attributes; chat messages stay untouched.
export function mountImmersiveReading(ctx, root) {
    const menu = document.getElementById('extensionsMenu');
    const chat = document.getElementById('chat');
    if (!menu || !chat) return;

    const row = document.createElement('div');
    row.id = 'tide-immersive-menu';
    row.innerHTML = `<button type="button" class="list-group-item flex-container flexGap5" aria-pressed="false">
        <i class="fa-solid fa-book-open-reader extensionsMenuExtensionButton" aria-hidden="true"></i>
        <span class="tide-immersive-label">沉浸阅读</span>
        <span class="tide-immersive-switch" aria-hidden="true"></span>
    </button>`;
    menu.append(row);

    const button = row.querySelector('button');
    const toast = document.createElement('div');
    toast.id = 'tide-immersive-toast';
    toast.setAttribute('role', 'status');
    document.body.append(toast);

    let toastTimer;
    let press;
    const storage = () => ctx().accountStorage;
    const key = 'tide-immersive-reading';
    const active = () => root.matches('[data-tide-reading],[data-tide-host-chat]');
    const enabled = () => root.hasAttribute('data-tide-immersive');
    const controlsShown = () => root.hasAttribute('data-tide-immersive-controls');
    const blockedTarget = target => target?.closest?.('a,button,input,textarea,select,option,label,summary,details,[contenteditable="true"],iframe,video,audio,.avatar,.mes_buttons,.mes_edit_buttons,.swipe_left,.swipe_right,.interactable');

    function notify(message) {
        toast.textContent = message;
        toast.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove('show'), 1500);
    }

    function updateButton() {
        const on = enabled();
        button.setAttribute('aria-pressed', String(on));
        row.classList.toggle('active', on);
    }

    function setControls(show, announce = true) {
        if (!enabled()) return;
        root.toggleAttribute('data-tide-immersive-controls', show);
        if (!show && document.activeElement?.matches?.('#send_textarea,#form_sheld input,#form_sheld textarea')) document.activeElement.blur();
        if (announce) notify(show ? '上下栏已显示' : '继续沉浸阅读');
    }

    function setEnabled(on, announce = true) {
        const next = Boolean(on);
        storage().setItem(key, next ? '1' : '0');
        root.toggleAttribute('data-tide-immersive', next);
        root.removeAttribute('data-tide-immersive-controls');
        press = null;
        if (next && document.activeElement?.matches?.('input,textarea,[contenteditable="true"]')) document.activeElement.blur();
        updateButton();
        if (announce) notify(next ? '已进入沉浸阅读 · 轻点正文中央唤回上下栏' : '已退出沉浸阅读');
    }

    function inCenter(event) {
        const viewport = window.visualViewport;
        const left = viewport?.offsetLeft || 0;
        const top = viewport?.offsetTop || 0;
        const width = viewport?.width || window.innerWidth;
        const height = viewport?.height || window.innerHeight;
        return event.clientX >= left + width * .18 && event.clientX <= left + width * .82
            && event.clientY >= top + height * .28 && event.clientY <= top + height * .72;
    }

    button.addEventListener('click', () => setEnabled(!enabled()));
    chat.addEventListener('pointerdown', event => {
        if (!enabled() || !event.isPrimary || event.button > 0 || blockedTarget(event.target) || !inCenter(event)) return;
        press = {id:event.pointerId, x:event.clientX, y:event.clientY, target:event.target};
    }, {passive:true});
    chat.addEventListener('pointercancel', () => { press = null; }, {passive:true});
    chat.addEventListener('pointerup', event => {
        const start = press;
        press = null;
        if (!start || start.id !== event.pointerId || blockedTarget(event.target) || !inCenter(event)) return;
        if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 12) return;
        const selection = window.getSelection?.();
        if (selection && !selection.isCollapsed) return;
        setControls(!controlsShown());
    }, {passive:true});

    function sync() {
        const available = active();
        row.hidden = !available;
        root.toggleAttribute('data-tide-immersive', available && storage().getItem(key) === '1');
        if (!available) toast.classList.remove('show');
        if (!available) root.removeAttribute('data-tide-immersive-controls');
        updateButton();
    }

    sync();
    return {sync, setEnabled, setControls, enabled};
}
