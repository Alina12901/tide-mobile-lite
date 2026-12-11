const storageKey = 'tide-message-counts';
const selector = ':scope > .mes_block > .mes_text';
const footerSelector = '.tide-message-counts';
const countableRow = '.mes[mesid]:not([mesid="0"])';
const textEncoder = new TextEncoder();
// Match SillyTavern's generic estimate using UTF-8 byte length.
const bytesPerToken = 3.35;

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
    const {eventSource, eventTypes} = getContext();
    let frame = 0;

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
        const messages = options.tokens ? getContext().chat : null;
        const generating = document.body.dataset.generating === 'true';
        for (const row of pending) {
            pending.delete(row);
            const body = row.querySelector(selector);
            if (!body || !visible.has(row)) continue;
            if (!row.matches(countableRow)) {
                putFooter(body, '');
                continue;
            }
            const showTokens = options.tokens && row.matches('[is_user="false"][is_system="false"]');
            if (row.querySelector('.mes_edit_textarea') || body.querySelector('textarea')) {
                putFooter(body, '');
                continue;
            }
            const index = Number(row.getAttribute('mesid'));
            const unfinished = showTokens && generating && index >= messages.length - 1;
            const source = showTokens && !unfinished ? messages[index]?.mes : null;
            const text = options.chars ? body.innerText.trim() : '';
            let result = results.get(row);
            if (!result) {
                result = {};
                results.set(row, result);
            }
            const parts = [];
            if (text) {
                if (result.text !== text) {
                    result.text = text;
                    result.chars = 0;
                    for (const char of text) if (!/\s/u.test(char)) result.chars++;
                }
                parts.push(`${result.chars} 字`);
            }
            if (typeof source === 'string' && source) {
                if (result.tokenSource !== source) {
                    result.tokenSource = source;
                    result.tokens = source.trim() ? Math.ceil(textEncoder.encode(source).length / bytesPerToken) : 0;
                }
                if (result.tokens > 0) parts.push(`约 ${result.tokens} Token`);
            }
            putFooter(body, parts.join(' · '));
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
                visible.forEach(schedule);
            } else if (target === chat) {
                for (const row of removedNodes) if (row.matches?.('.mes')) {
                    intersection.unobserve(row);
                    visible.delete(row);
                    pending.delete(row);
                }
                for (const row of addedNodes) if (row.matches?.(countableRow)) intersection.observe(row);
            } else {
                const element = target.nodeType === Node.TEXT_NODE ? target.parentElement : target;
                if (element?.closest('.mes_block > .mes_text')) schedule(element.closest('.mes'));
                else if ([...addedNodes,...removedNodes].some(node => node.matches?.('.mes_text'))) schedule(element?.closest('.mes'));
            }
        }
    });
    changes.observe(chat, {childList:true, characterData:true, subtree:true});
    const refresh = () => visible.forEach(schedule);
    const events = options.tokens ? [eventTypes.GENERATION_ENDED, eventTypes.MESSAGE_SWIPED, eventTypes.MESSAGE_UPDATED, eventTypes.CHAT_CHANGED].filter(Boolean) : [];
    for (const event of events) eventSource.on(event, refresh);
    if (options.tokens) changes.observe(document.body, {attributes:true, attributeFilter:['data-generating']});
    chat.querySelectorAll(`:scope > ${countableRow}`).forEach(row => intersection.observe(row));
    return () => {
        for (const event of events) eventSource.removeListener(event, refresh);
        changes.disconnect();
        intersection.disconnect();
        cancelAnimationFrame(frame);
        visible.clear();
        pending.clear();
        chat.querySelectorAll(`:scope > .mes > .mes_block > ${footerSelector}`).forEach(footer => footer.remove());
    };
}
