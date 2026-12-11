const host=parent.starTideMobile;
const ctx=host.ctx;
let page='home',layer='',lastFocus,recents=[],recentError=false,requestId=0;
const tools={'设定与连接':[['世界书','book'],['API 连接','api'],['预设与提示词','pen'],['高级格式','settings']], '角色与会话':[['角色相册','album'],['聊天记录','history'],['原版角色管理','person'],['用户人设','person'],['群聊','chat']], '工作台':[['Token 用量','box'],['扩展与正则','box'],['主题与背景','palette'],['用户设置','box']]};
function menuItem(k,name,to=name){return `<button class="tool" data-go="${safe(to)}">${I(k)}<span>${safe(name)}</span><i class="tail">›</i></button>`}
function closePanel(){if(!layer)return;dismissDeleteNotice();$('#shade').hidden=true;layer='';[...$('#app').children].forEach(node=>node.inert=false);if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true})}
function fail(err){pop('sheet','暂时无法打开','潮汐来信',`<p class="hint">${safe(err.message||'请稍后重试')}</p>`)}
function appearance(){const skin=ctx().accountStorage.getItem('tide-mobile-skin')==='paper'?'paper':'native';document.documentElement.dataset.skin=skin;const night=host.appearance();document.documentElement.dataset.mode=night?'night':'day';const btn=$('#lightSwitch');btn.hidden=skin==='paper';btn.innerHTML=I(night?'sun':'moon');btn.ariaLabel=night?'切换日间模式':'切换夜间模式';btn.setAttribute('aria-pressed',String(night));$('#app').style.removeProperty('--wall');$('#app').classList.remove('wall');
    const hero = skin==='paper' ? null : host.heroGlobal?.() && host.globalBackground?.();
    $('#app').style.setProperty('--hero-wall', hero || 'none');
    $('#app').classList.toggle('globalHero', Boolean(hero));}
function noteOf(a){const c=ctx();const group=a.group?c.groups.find(g=>String(g.id)===String(a.group)):null;const ch=c.characters.find(x=>x?.avatar===(group?.members?.[0]??a.avatar));if(!(ch||group))return null;return {avatar:ch?.avatar||'',group:group?.id,file:a.file_id||a.file_name?.replace(/\.jsonl$/,''),name:group?.name||ch.name,count:a.chat_items}}
function image(avatar){return avatar?`<img src="${safe(ctx().getThumbnailUrl('avatar',avatar))}" alt="" loading="lazy">`:''}
function lead(){const c=ctx(),active=c.chatId&&noteOf({avatar:c.characters[c.characterId]?.avatar,group:c.groupId,file_id:c.chatId,chat_items:c.chat.length});return active||recents[0]}
const recentPreviewCount = 3;
const recentExpandedCount = 15;
let recentExpanded = false;
function recentList() {
    const visible = document.documentElement.dataset.skin === 'paper'
        ? recents.slice(0, recentExpanded ? recentExpandedCount : recentPreviewCount)
        : recents;
    return visible.length ? visible.map((r,i)=>`<button class="listing" data-recent="${i}">${image(r.avatar).replace('<img','<img class="thumb"')}<span class="rinfo"><b>${safe(r.name)}</b><small>${safe(r.file||'')}</small></span><span>›</span></button>`).join('')
        : `<p class="blank">${recentError?'最近会话读取失败':'暂无最近会话'}</p>`;
}
function refreshRecentList() {
    const list = $('#home .recentShort');
    if (!list) return;
    list.innerHTML = recentList();
    const toggle = $('#recentToggle');
    if (!toggle) return;
    list.id = 'homeRecent';
    toggle.hidden = recents.length <= recentPreviewCount;
    toggle.setAttribute('aria-expanded', String(recentExpanded && !toggle.hidden));
    const expandedCount = Math.min(recents.length, recentExpandedCount);
    toggle.textContent = recentExpanded ? '收起 ⌃' : `展开 ${expandedCount} 条 ⌄`;
}
function resumeContent(){const r=lead();return `${r?.avatar ? `<img src="/characters/${safe(encodeURIComponent(r.avatar))}" alt="" decoding="async">` : ''}<small class="en">${r?`继续上次聊天　 /　 第 ${r.count??0} 章`:'开启一段聊天'}</small><h2>${safe(r?.name||'选择角色')}</h2><span class="next">${I('next')}</span>`}
function homeDraw(){
    const paper = document.documentElement.dataset.skin === 'paper';
    if ($('#home .hero')) {
        drawVersionNotice();
        $('#home [data-resume]').innerHTML = resumeContent();
        refreshRecentList();
        $('#home .ledgerTile').outerHTML = ledgerTile();
        return;
    }
    const historyAccess = paper
        ? '<button type="button" id="recentToggle" class="hint" aria-controls="homeRecent" hidden></button>'
        : '<button data-go="聊天记录" class="hint">全部 ›</button>';
    $('#home').innerHTML=`<div class="hero">${art}<div class="heroCopy"><span class="cap">01　/　THE READING ROOM</span><h1>潮汐来信</h1><p>潮声未歇，故事待续。</p></div><small class="folio en">XINGCHUI　 ·　 VOL. 01</small></div><div class="homebody"><div class="sect"><h2>续读</h2><small>LAST CONVERSATION</small></div><button class="resume" data-resume>${resumeContent()}</button><div class="sect"><h2>人间清欢</h2><small>WORKSPACE</small></div><div class="tiles">${[['book','世界书','条目与世界设定'],['api','API 连接','模型与连接配置'],['pen','预设与提示词','当前预设与生成参数'],[paper?'history':'box',paper?'聊天记录':'酒馆目录',paper?'按角色翻阅存档':'其余设置与工具']].map(([k,n,l])=>`<button class="tile" data-go="${n}">${I(k)}<b>${n}</b><small>${l}</small></button>`).join('')}${ledgerTile()}</div><div class="sect"><h2>最近会话</h2>${historyAccess}</div><div class="glass recentShort"></div></div>`;
    refreshRecentList();
    const toggle = $('#recentToggle');
    if (toggle) {
        toggle.onclick = () => {
            recentExpanded = !recentExpanded;
            refreshRecentList();
            if (recentExpanded) {
                $('#homeRecent').children[recentPreviewCount]?.scrollIntoView({block:'nearest'});
            }
        };
    }
    drawVersionNotice();
}
let available = [], filtered = [], shown = 0, sentinel, flip, generation = 0;
let folderShelf;
const BATCH = 12;
const albumViewKey = 'tide-album-view';
let albumView = 'cover';
const albumViewControls = document.createElement('div');
albumViewControls.className = 'albumViews';
albumViewControls.setAttribute('role', 'group');
albumViewControls.setAttribute('aria-label', '角色展示模式');
albumViewControls.innerHTML = '<button type="button" data-view="cover">相册</button><button type="button" data-view="small">小图</button>';
const albumSortLabel = $('#albumSort').closest('label');
const albumToolbar = document.createElement('div');
albumToolbar.className = 'albumToolbar';
albumSortLabel.before(albumToolbar);
albumToolbar.append(albumSortLabel, albumViewControls);
function setAlbumView(view) {
    albumView = view === 'small' ? 'small' : 'cover';
    $('#album').dataset.view = albumView;
    $('#album > .hint').textContent = albumView === 'small' ? '点小图进入聊天。' : '轻点封面读小传，上下滑动继续挑选。';
    for (const button of albumViewControls.children) button.setAttribute('aria-pressed', String(button.dataset.view === albumView));
}
setAlbumView(albumView);
albumViewControls.addEventListener('click', event => {
    const button = event.target.closest('[data-view]');
    if (!button || button.dataset.view === albumView) return;
    setAlbumView(button.dataset.view);
    ctx().accountStorage.setItem(albumViewKey, albumView);
    filterCards();
});
function releaseCards() {
    generation++;
    folderShelf?.leave();
    sentinel?.disconnect();
    flip?.resetCovers();
    $('#rm_print_characters_block').replaceChildren();
    available = filtered = [];
    shown = 0;
}
function drawBatch() {
    if (!flip || page !== 'album') return;
    const small = albumView === 'small';
    const cards = filtered.slice(shown, shown + BATCH).map(({ch,i}) => {
        const el = document.createElement('div');
        el.className = small ? 'albumSmallCard' : 'character_select';
        el.dataset.chid = i;
        el.dataset.avatar = ch.avatar;
        if (small) {
            const button = document.createElement('button');
            button.className = 'albumSmallOpen';
            button.type = 'button';
            const cover = new Image();
            cover.alt = '';
            cover.loading = 'lazy';
            cover.decoding = 'async';
            cover.src = ctx().getThumbnailUrl('avatar', ch.avatar);
            const name = document.createElement('span');
            name.textContent = ch.name || '未命名角色';
            button.ariaLabel = `进入聊天 · ${name.textContent}`;
            button.append(cover, name);
            el.append(button);
        }
        return el;
    });
    if (!small) flip.enhanceBatch(cards);
    folderShelf?.decorate(cards);
    $('#rm_print_characters_block').append(...cards);
    shown += cards.length;
    sentinel?.disconnect();
    if (shown < filtered.length) sentinel?.observe($('#result'));
}
function filterCards() {
    if (!flip || page !== 'album') return;
    const query = $('#searchBox').value.trim().toLocaleLowerCase();
    filtered = available.filter(({ch}) => ch.name?.toLocaleLowerCase().includes(query) && folderShelf?.matches(ch.avatar));
    shown = 0;
    flip?.resetCovers();
    $('#rm_print_characters_block').replaceChildren();
    $('#result').textContent = `${filtered.length} 位角色`;
    sentinel?.disconnect();
    sentinel = new IntersectionObserver(entries => { if(entries.some(e=>e.isIntersecting)) drawBatch() }, {root:$('#album'),rootMargin:'180px'});
    drawBatch();
}
const albumSortKey = 'tide-album-sort';
const albumNames = new Intl.Collator('zh-CN-u-co-pinyin', {numeric:true, sensitivity:'base'});
let albumIndex = new Map(), sortedCards = [], sortedMode;
const pendingVisits = new Map();
window.noteAlbumVisit = (avatar, time) => { if (albumIndex.has(avatar)) pendingVisits.set(avatar, time); };
function compareCards(a,b,mode) {
    if (mode === 'recent' && a.lastPlayed !== b.lastPlayed) return b.lastPlayed - a.lastPlayed;
    return albumNames.compare(a.name,b.name) || a.i-b.i;
}
function prepareAlbum(characters,store,mode) {
    const changed = [];
    let count = 0, rebuild = mode !== sortedMode;
    characters.forEach((ch,i) => {
        if (!ch?.avatar) return;
        count++;
        let row = albumIndex.get(ch.avatar);
        if (!row) {
            row = {opened:Number(store.getItem('tide-last-play:'+ch.avatar)) || 0};
            albumIndex.set(ch.avatar,row);
            rebuild = true;
        }
        if (pendingVisits.has(ch.avatar)) row.opened = pendingVisits.get(ch.avatar);
        const lastPlayed = Math.max(row.opened, Number(ch.date_last_chat) || 0);
        const name = ch.name || '';
        if (row.name !== name || row.i !== i || (mode === 'recent' && lastPlayed !== row.lastPlayed)) changed.push(row);
        if (row.ch !== ch || row.i !== i || row.name !== name || row.lastPlayed !== lastPlayed) {
            Object.assign(row,{ch,i,name,lastPlayed});
        }
    });
    pendingVisits.clear();
    if (albumIndex.size !== count) {
        for (const [avatar,row] of albumIndex) if (characters[row.i]?.avatar !== avatar) albumIndex.delete(avatar);
        rebuild = true;
    }
    const compare = (a,b)=>compareCards(a,b,mode);
    if (rebuild || changed.length > 8) sortedCards = [...albumIndex.values()].sort(compare);
    else for (const row of changed) sortedCards.splice(sortedCards.indexOf(row),1);
    if (!rebuild && changed.length <= 8) for (const row of changed) {
        let low=0, high=sortedCards.length;
        while(low<high){const mid=(low+high)>>>1;if(compare(sortedCards[mid],row)<0)low=mid+1;else high=mid;}
        sortedCards.splice(low,0,row);
    }
    sortedMode = mode;
    return sortedCards;
}
async function gallery() {
    releaseCards();
    const ticket = generation;
    let folders;
    try { [flip, folders] = await Promise.all([import('./flip.js'),import('./folders.js')]); } catch { return fail(Error('相册暂时无法加载，请重试')); }
    if (ticket !== generation || page !== 'album') return;
    const store = ctx().accountStorage;
    setAlbumView(store.getItem(albumViewKey));
    const sortSelect = $('#albumSort');
    sortSelect.value = store.getItem(albumSortKey) === 'name' ? 'name' : 'recent';
    available = prepareAlbum(ctx().characters,store,sortSelect.value);
    sortSelect.onchange = () => {
        store.setItem(albumSortKey,sortSelect.value);
        available = prepareAlbum(ctx().characters,store,sortSelect.value);
        folderShelf.enter(available);
        filterCards();
    };
    folderShelf ??= folders.albumFolders({album:$('#album'), search:$('#searchLabel'), storage:()=>ctx().accountStorage,
        thumbnail:avatar=>ctx().getThumbnailUrl('avatar',avatar), escape:safe, close:closePanel, filter:filterCards,
        sheet:(title,body)=>{pop('sheet',title,'ALBUM',body);$('#shade').classList.add('folderDialog')}});
    folderShelf.enter(available);
    filterCards();
}
let atlas, atlasGeneration=0;
function stopAtlas(){atlasGeneration++;atlas?.stop();atlas=null}
async function openAtlas(options={}){
    const origin=page, ticket=++atlasGeneration;
    try {
        const [{mountAtlas},store]=await Promise.all([import('./atlas.js'),host.atlasStore()]);
        if(ticket!==atlasGeneration)return;
        if(!document.querySelector('#tide-atlas-css')){const css=document.createElement('link');css.id='tide-atlas-css';css.rel='stylesheet';css.href='atlas.css';document.head.append(css)}
        closePanel();
        atlas=mountAtlas(store,()=>{if(origin==='album'){stopAtlas();page='album';$('#album').hidden=false;$('#brand').innerHTML='<b>星垂</b><small>TAVERN</small>';options.focus?.focus({preventScroll:true})}else if(origin==='desk'){stopAtlas();window.showChatDesk()}else{go(origin);$('#home [data-go="世界书"]')?.focus({preventScroll:true})}},options);
        if($('#desk'))$('#desk').hidden=true;page='atlas';$('#home').hidden=$('#album').hidden=true;
    }catch(err){if(ticket===atlasGeneration)fail(err)}
}
window.suspendTide = () => { requestId++; resetDesk();stopAtlas(); releaseCards(); closePanel() };
let chatOrigin = 'home';
function setReading(active, visitingDesk = false) {
    $('#app').classList.toggle('reading', active);
    host.reading?.(active, visitingDesk);
}
function returnFromChat() {
    if (chatOrigin === 'album') go('album');
    else window.showTideHome();
}
window.refreshChatTitle = () => {
    if (page !== 'chat') return;
    const c = ctx();
    const group = c.groups?.find(g => c.groupId != null && String(g.id) === String(c.groupId));
    $('#brand').innerHTML = `<b>${safe(group?.name || c.characters?.[c.characterId]?.name || '当前会话')}</b><small>DIALOGUE</small>`;
};
window.showTideChat = () => {
    if (page === 'home' || page === 'album') chatOrigin = page;
    requestId++;
    closePanel();
    stopAtlas();
    resetDesk();
    if (page === 'album') releaseCards();
    page = 'chat';
    $('#home').hidden = $('#album').hidden = $('#nav').hidden = true;
    $('#left').ariaLabel = '返回' + (chatOrigin === 'album' ? '角色相册' : '首页');
    $('#left').innerHTML = I('left');
    $('#left').onclick = returnFromChat;
    $('#right').ariaLabel = '角色资料与会话工具';
    $('#right').innerHTML = I('person');
    $('#right').onclick = window.showChatDesk;
    window.refreshChatTitle();
    appearance();
    setReading(true);
};
function go(k){setReading(false);resetDesk();stopAtlas();closePanel();if(page==='album'&&k!=='album')releaseCards();page=k;$('#album').hidden=k!=='album';$('#home').hidden=k!=='home';$('#brand').innerHTML='<b>星垂</b><small>TAVERN</small>';$('#nav').innerHTML=[['home','首页'],['album','角色'],['chat','聊天']].map(([x,n])=>`<button data-tab="${x}" class="${k===x?'on':''}">${I(x)}${n}</button>`).join('');if(k==='album')gallery();else homeDraw()}
const shortcutsKey = 'tide-plugin-shortcuts';
function savedPluginShortcuts() {
    try {
        const entries = JSON.parse(ctx().accountStorage.getItem(shortcutsKey));
        if (Array.isArray(entries)) return entries.filter(entry => typeof entry?.key === 'string' && typeof entry.label === 'string');
    } catch { /* No saved shortcuts. */ }
    return [];
}
function drawer() {
    const saved = savedPluginShortcuts();
    const sections = Object.entries(tools).map(([group, items]) =>
        `<p class="cap group">${group}</p>${items.map(([name, icon]) => menuItem(icon, name)).join('')}`).join('');
    const shortcuts = saved.map(({key, label}) =>
        `<button class="tool" type="button" data-plugin-shortcut="${safe(key)}">${I('box')}<span>${safe(label)}</span><i class="tail" aria-hidden="true">›</i></button>`).join('');
    pop('drawer','酒馆目录','INDEX　 /　 XINGCHUI',
        (shortcuts ? `<p class="cap group">扩展快捷入口</p>${shortcuts}` : '') + sections);
    const add = $('#panel [data-close]');
    add.type = 'button';
    add.removeAttribute('data-close');
    add.classList.add('pluginShortcutAdd');
    add.ariaLabel = '添加或移除扩展快捷入口';
    add.innerHTML = I('plus');
    add.onclick = pluginShortcutPicker;
    for (const button of $('#panel').querySelectorAll('[data-plugin-shortcut]')) {
        button.onclick = async () => {
            try {
                await host.openPluginShortcut(button.dataset.pluginShortcut);
                $('#pluginShortcutStatus')?.remove();
            } catch (error) {
                let status = $('#pluginShortcutStatus');
                if (!status) {
                    status = document.createElement('p');
                    status.id = 'pluginShortcutStatus';
                    status.className = 'hint';
                    status.setAttribute('role', 'status');
                    button.after(status);
                }
                status.textContent = error.message;
            }
        };
    }
}
function pluginShortcutPicker() {
    const saved = new Map(savedPluginShortcuts().map(entry => [entry.key, entry]));
    const candidates = new Map(host.pluginShortcuts().map(entry => [entry.key, entry]));
    const entries = new Map([...saved, ...candidates]);
    const choices = [...entries.values()].map(({key, label}) =>
        `<label class="tideChoice pluginShortcutChoice"><input type="checkbox" value="${safe(key)}" ${saved.has(key) ? 'checked' : ''}><span>${safe(label)}${candidates.has(key) ? '' : '<small>当前不可用</small>'}</span></label>`).join('');
    pop('drawer','添加扩展入口','', `<form id="pluginShortcutPicker">
        ${choices || '<p class="hint">当前没有可添加的扩展设置或顶栏入口。</p>'}
        <div class="tideControls"><button type="button" id="pluginShortcutBack">返回目录</button>${choices ? '<button type="submit">保存</button>' : ''}</div>
    </form>`);
    $('#pluginShortcutBack').onclick = drawer;
    $('#pluginShortcutPicker').onsubmit = event => {
        event.preventDefault();
        const selected = [...event.currentTarget.querySelectorAll('input:checked')].map(input => entries.get(input.value));
        ctx().accountStorage.setItem(shortcutsKey, JSON.stringify(selected));
        drawer();
    };
}
let versionState = '';
function themePanel() {
    const global = host.heroGlobal?.();
    const skin = ctx().accountStorage.getItem('tide-mobile-skin') === 'paper' ? 'paper' : 'native';
    pop('sheet','主题与背景','APPEARANCE', '<h3>潮汐界面</h3>' +
        menuItem('home', (skin === 'native' ? '✓ ' : '') + '潮汐原生','skin-native') +
        menuItem('book', (skin === 'paper' ? '✓ ' : '') + '纸间潮汐','skin-paper') +
        '<p class="hint">只更换潮汐外观；角色翻卡、文件夹、聊天记录和阅读工具仍使用原功能。</p>' +
        menuItem('palette','美化叠加设置','layers') + '<h3>首页题图</h3>' +
        menuItem('moon', (global ? '' : '✓ ') + '潮汐月景','hero-default') +
        menuItem('palette', (global ? '✓ ' : '') + '跟随全局背景','hero-global') +
        (global && !host.globalBackground?.() ? '<p class="hint">当前全局背景为空。点「选择酒馆背景」选一张图。</p>' : '') +
        menuItem('palette','选择酒馆背景','酒馆背景') + menuItem('history','检查潮汐更新','检查更新') +
        '<p class="hint" role="status" data-update-status></p><button class="action" hidden data-install-tide></button>' + menuItem('left','返回原版酒馆','original') + `<p class="hint">${safe(host.reopenHint || '')}</p>`);
    $('[data-update-status]').textContent = versionState;
    renderInstallButton();
}
async function refreshUpdate(manual) {
    if (!host.updateState) return;
    const status = () => $('[data-update-status]');
    if (manual && status()) status().textContent = '正在检查…';
    try {
        const state = await host.updateState(manual);
        versionState = state.message;
        window.applyTideUpdate(state);
    } catch { versionState = '暂时无法连接更新服务，可以稍后再试。'; }
    if (status()) status().textContent = versionState;
}
window.addEventListener('load', () => setTimeout(() => refreshUpdate(false), 1600), {once:true});
async function openHistory(){
    pop('sheet','聊天记录','CHAT HISTORY','<div data-history></div>');
    const box=$('[data-history]'),alive=()=>box.isConnected && layer==='聊天记录' && !$('#shade').hidden;
    const {mountHistory}=await import('./history.js');
    if(alive())await mountHistory(box,{ctx,host,noteOf,safe,alive,afterDelete:r=>{
        requestId++;
        recents=recents.filter(x=>!(x.group===r.group && x.avatar===r.avatar && x.file===r.file));
        if($('#home .recentShort')){ refreshRecentList(); $('#home [data-resume]').innerHTML=resumeContent(); }
    }});
}
function route(n){if(n==='layers')return layerPanel();if(n==='reader')return readerPanel();if(n==='version-details')return themePanel();if(n==='later'){ctx().accountStorage.setItem('tide-snooze',updateIdentity());return drawVersionNotice()} if(n==='编辑绑定人设')return host.drawer('用户人设',{scope:'当前会话　/　搭配人设',after:refreshDeskPersona});if(n==='酒馆目录')return drawer();if(n==='世界书')return openAtlas();if(n==='角色相册')return go('album');if(n==='聊天记录')return openHistory();if(n==='Token 用量'||n==='token')return showLedger();if(n==='主题与背景')return themePanel();if(n==='检查更新')return refreshUpdate(true);if(n==='skin-native'||n==='skin-paper'){ctx().accountStorage.setItem('tide-mobile-skin',n==='skin-paper'?'paper':'native');appearance();$('#home').replaceChildren();homeDraw();return themePanel()}if(n==='hero-default'||n==='hero-global'){host.heroGlobal(n==='hero-global');appearance();return themePanel()}if(n==='original'){closePanel();host.restore();return}return host.drawer(n,{scope:page==='desk'?'当前会话　/　手边工具':'人间清欢　/　WORKSPACE'})}
window.showTideHome=async()=>{appearance();go('home');const seq=++requestId;try{const res=await fetch('/api/chats/recent',{method:'POST',headers:ctx().getRequestHeaders(),body:JSON.stringify({max:16,pinned:[]})});if(!res.ok)throw Error();const data=await res.json();if(seq!==requestId)return;recents=data.map(noteOf).filter(Boolean);recentError=false}catch{if(seq!==requestId)return;recentError=true}if(page==='home'){
    $('#home [data-resume]').innerHTML=resumeContent();
    refreshRecentList();
}};
function routeTool(button) {
    if (button.dataset.go === '角色设定中的角色管理') {
        return host.drawer('原版角色管理', {
            scope: '当前会话　/　角色设定',
            characterAvatar: button.dataset.characterAvatar,
        });
    }
    return route(button.dataset.go);
}
async function resumeChat(){const r=lead();if(r)await host.open(r);else go('album')}
document.addEventListener('click',async e=>{try{if(e.target===$('#shade')||e.target.closest('[data-close]'))return closePanel();const btn=e.target.closest('[data-go],[data-tab],[data-recent],[data-resume],.star-enter');if(!btn)return;if(btn.matches('.star-enter'))await host.open({avatar:btn.closest('[data-avatar]').dataset.avatar});else if(btn.hasAttribute('data-resume')||btn.dataset.tab==='chat')await resumeChat();else if(btn.hasAttribute('data-recent'))await host.open(recents[Number(btn.dataset.recent)]);else if(btn.dataset.tab)go(btn.dataset.tab);else await routeTool(btn)}catch(err){fail(err)}});
$('#album').addEventListener('click', async event => {
    const button = event.target.closest('.albumSmallOpen');
    if (!button) return;
    try { await host.open({avatar:button.closest('[data-avatar]').dataset.avatar}); }
    catch (error) { fail(error); }
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(layer)closePanel();else if(atlas)atlas.back();else if(page==='desk')window.showTideChat();else if(page==='chat')returnFromChat();else if(page==='album')go('home')}});
icons.moon='M20 14a8.5 8.5 0 0 1-10-11A9 9 0 1 0 20 14z';icons.sun='M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2';$('#left').ariaLabel='全部功能';$('#left').innerHTML=I('menu');$('#left').onclick=drawer;$('#right').ariaLabel='外观选项';$('#right').innerHTML=I('settings');$('#right').onclick=()=>route('主题与背景');$('#lightSwitch').onclick=()=>{host.toggleNight();appearance()};$('#searchLabel').insertAdjacentHTML('afterbegin',I('search'));$('#searchBox').oninput=filterCards;

window.refreshTideTheme=appearance;
let deskGeneration=0;
function resetDesk(){deskGeneration++;$('#right').ariaLabel='外观选项';$('#right').innerHTML=I('settings');$('#right').onclick=()=>route('主题与背景');const desk=$('#desk');if(desk)desk.hidden=true;$('#right').hidden=false;$('#nav').hidden=false;$('#left').onclick=drawer;$('#left').ariaLabel='全部功能';$('#left').innerHTML=I('menu')}
function refreshDeskPersona() {
    const box = $('#desk [data-desk-persona]');
    if (!box) return;
    const c = ctx(), settings = c.powerUserSettings || {};
    const group = c.groupId != null && c.groupId !== '';
    const target = group ? c.groupId : c.characters?.[c.characterId]?.avatar;
    const name = id => settings.personas?.[id] || id;
    const bound = Object.entries(settings.persona_descriptions || {}).filter(([, profile]) =>
        profile?.connections?.some(link => link.type === (group ? 'group' : 'character') && String(link.id) === String(target))
    ).map(([id]) => name(id));
    const locked = c.chatMetadata?.persona;
    box.innerHTML = `<p>${group ? '本群绑定' : '此卡绑定'} · ${safe(bound.join('、') || '未绑定')}</p>` +
        (locked ? `<p>本聊天锁定 · ${safe(name(locked))}</p>` : '') +
        `<p>当前使用 · ${safe(c.name1 || '未选择')}</p>` + menuItem('pen','修改人设与绑定','编辑绑定人设');
}
window.showChatDesk=async()=>{
    setReading(false, true);
    closePanel();stopAtlas();const ticket=++deskGeneration;page='desk';appearance();$('#album').hidden=$('#home').hidden=$('#nav').hidden=$('#right').hidden=true;
    let desk=$('#desk');if(!desk){desk=document.createElement('section');desk.id='desk';desk.className='page pad';$('#nav').before(desk)}desk.hidden=false;$('#brand').innerHTML='<b>星垂</b><small>DIALOGUE</small>';$('#left').innerHTML=I('left');$('#left').ariaLabel='返回当前聊天';$('#left').onclick=window.showTideChat;
    const c=ctx(),group=c.groups?.find(g=>c.groupId!=null&&String(g.id)===String(c.groupId)),ch=c.characters?.[c.characterId],members=group?(group.members||[]).map(a=>c.characters.find(v=>v?.avatar===a)).filter(Boolean):ch?[ch]:[];
    const title=group?.name||ch?.name||'当前会话';const section=(k,t)=>`<div class="sect"><h2>${t}</h2><small>${k}</small></div>`;
    desk.innerHTML=`<span class="cap">FIELD NOTES　 /　 当前会话</span><h1 class="title">${safe(title)}</h1><p class="hint">最近角色回复 · ${safe(host.reasoningStatus())}</p><div class="glass">${menuItem('pen','阅读设置','reader')}</div><div data-profiles></div>${section('PERSONA','搭配人设')}<div class="glass deskPersona" data-desk-persona></div>${section('LINKED BOOKS','关联世界书')}<div class="glass" data-desk-books><p class="blank">正在整理书目…</p></div>${section('WORKSPACE','手边工具')}<div class="glass">${menuItem('api','API 连接')}${menuItem('pen','预设与提示词')}${menuItem('box','Token 用量')}${menuItem('box','酒馆目录')}</div><p class="hint" style="margin-top:14px">连接、预设与用量为全局设置。</p>`;
    refreshDeskPersona();
    desk.scrollTop = 0;
    const inflight = new Map();
    async function resolveCharacter(member) {
        const list = ctx().characters;
        const index = list.findIndex(item => item?.avatar === member.avatar);
        const current = list[index];
        if (!current) throw Error('找不到角色');
        if (!current.shallow && (current.data || current.first_mes || current.description)) return current;
        if (!inflight.has(member.avatar)) {
            const load = (async () => {
                await ctx().unshallowCharacter(String(index));
                const full = ctx().characters.find(item => item?.avatar === member.avatar);
                if (!full || full.shallow) throw Error('暂时无法读取角色');
                return full;
            })();
            inflight.set(member.avatar, load);
        }
        try { return await inflight.get(member.avatar); }
        finally { inflight.delete(member.avatar); }
    }
    const profiles = desk.querySelector('[data-profiles]');
    try {
        const { mountProfile } = await import('./profile.js');
        if (ticket !== deskGeneration || page !== 'desk') return;
        for (const member of members) mountProfile(profiles, member, resolveCharacter);
    } catch { profiles.textContent = '暂时无法打开角色设定。'; }
    try {
        const bindings = [];
        for (const member of members) {
            if (ticket !== deskGeneration || page !== 'desk') return;
            bindings.push(await host.linkedBooks(await resolveCharacter(member)));
        }
        if (ticket !== deskGeneration || page !== 'desk') return;
        const names=[...new Set([c.chatMetadata?.world_info,...bindings.flat()].filter(Boolean))];const box=desk.querySelector('[data-desk-books]');box.innerHTML=names.length?names.map((name,i)=>`<button class="tool" data-bound="${i}">${I('book')}<span>${safe(name)}</span><i class="tail">›</i></button>`).join(''):'<p class="blank">这个会话和角色没有关联世界书。</p>';box.onclick=e=>{const t=e.target.closest('[data-bound]');if(t)openAtlas({book:names[+t.dataset.bound],scope:title})};
    }catch{if(ticket===deskGeneration)desk.querySelector('[data-desk-books]').textContent='暂时无法读取关联书目。'}
};
document.addEventListener('click',e=>{const link=e.target.closest('.tide-book-link');if(link)openAtlas({book:link.dataset.book,scope:link.closest('.character_select')?.querySelector('.star-back-name')?.textContent||'角色相册',focus:link})});
