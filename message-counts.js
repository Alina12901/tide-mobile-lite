const storageKey = 'tide-message-counts';
const selector = ':scope > .mes_block > .mes_text';
const footerSelector = '.tide-message-counts';

export function createMessageCounts(getContext, isReading) {
    let settings;
    let stopWatching;

    function read() {
        if (!settings) {
            let saved;
            try { saved = JSON.parse(getContext().accountStorage.getItem(storageKey)); } catch { /* First use. */ }
            settings = {chars: saved?.chars === true, tokens: saved?.tokens === true};
        }
        return {...settings};
    }

    function sync() {
        const options = read();
        const chat = isReading() && (options.chars || options.tokens) && document.getElementById('chat');
        if (!chat) {
            stopWatching?.();
            stopWatching = null;
        } else if (!stopWatching) {
            stopWatching = watch(chat, options, getContext);
        }
    }

    function save(values) {
        settings = {...read(), ...values};
        getContext().accountStorage.setItem(storageKey, JSON.stringify(settings));
        stopWatching?.();
        stopWatching = null;
        sync();
    }

    return {read, sync, save};
}

function watch(chat, options, getContext) {
    const visible = new Set();
    const pending = new Set();
    const results = new WeakMap();
    let frame = 0;
    let counting = false;
    let active = true;

    function schedule(row) {
        if (!visible.has(row)) return;
        pending.add(row);
        if (!frame) frame = requestAnimationFrame(render);
    }

    function putFooter(body, text) {
        let footer = body.nextElementSibling;
        if (!footer?.matches(footerSelector)) {
            if (!text) return;
            footer = document.createElement('div');
            footer.className = 'tide-message-counts';
            body.after(footer);
        }
        if (!text) footer.remove();
        else if (footer.textContent !== text) footer.textContent = text;
    }

    function render() {
        frame = 0;
        for (const row of pending) {
            pending.delete(row);
            const body = row.querySelector(selector);
            if (!body || !visible.has(row)) continue;
            const showTokens = options.tokens && row.matches('[is_user="false"][is_system="false"]');
            const text = (options.chars || showTokens) && !body.querySelector('textarea') ? body.innerText.trim() : '';
            if (!text) {
                putFooter(body, '');
                continue;
            }
            let result = results.get(row);
            if (result?.text !== text) {
                let chars = 0;
                if (options.chars) for (const char of text) if (!/\s/u.test(char)) chars++;
                result = {text, chars};
                results.set(row, result);
            }
            const parts = [];
            if (options.chars) parts.push(`${result.chars} 字`);
            if (showTokens && result.tokens !== undefined) parts.push(`${result.tokens ?? '—'} Token`);
            putFooter(body, parts.join(' · '));

            if (showTokens && !counting && result.tokens === undefined && document.body.dataset.generating !== 'true') {
                counting = true;
                const context = getContext();
                Promise.resolve().then(() => context.getTokenCountAsync(text, 0)).then(count => {
                    result.tokens = Number.isFinite(count) ? count : null;
                }).catch(() => { result.tokens = null; }).finally(() => {
                    counting = false;
                    if (active) visible.forEach(schedule);
                });
            }
        }
    }

    const intersection = new IntersectionObserver(entries => {
        for (const {target, isIntersecting} of entries) {
            if (isIntersecting && target.parentElement === chat) {
                visible.add(target);
                schedule(target);
            } else {
                visible.delete(target);
                pending.delete(target);
            }
        }
    }, {root:chat, rootMargin:'150px 0px'});

    const changes = new MutationObserver(records => {
        for (const {target, addedNodes, removedNodes} of records) {
            if (target === document.body) {
                if (document.body.dataset.generating !== 'true') visible.forEach(schedule);
            } else if (target === chat) {
                for (const row of removedNodes) if (row.matches?.('.mes')) {
                    intersection.unobserve(row);
                    visible.delete(row);
                    pending.delete(row);
                }
                for (const row of addedNodes) if (row.matches?.('.mes')) intersection.observe(row);
            } else {
                const element = target.nodeType === Node.TEXT_NODE ? target.parentElement : target;
                if (element?.closest('.mes_block > .mes_text')) schedule(element.closest('.mes'));
                else if ([...addedNodes,...removedNodes].some(node => node.matches?.('.mes_text'))) schedule(element?.closest('.mes'));
            }
        }
    });
    changes.observe(chat, {childList:true, characterData:true, subtree:true});
    changes.observe(document.body, {attributes:true, attributeFilter:['data-generating']});
    chat.querySelectorAll(':scope > .mes').forEach(row => intersection.observe(row));
    return () => {
        active = false;
        changes.disconnect();
        intersection.disconnect();
        cancelAnimationFrame(frame);
        visible.clear();
        pending.clear();
        chat.querySelectorAll(`:scope > .mes > .mes_block > ${footerSelector}`).forEach(footer => footer.remove());
    };
}
