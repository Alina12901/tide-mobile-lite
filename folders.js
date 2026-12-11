const storageKey = 'tide-folders-v2';
const pageSize = 24;

export function albumFolders({album, search, storage, thumbnail, sheet, close, filter, escape}) {
    let folders = [], current = '', editing = false, entries = [], visibleCount = pageSize;
    let members = new Set(), assigned = new Set(), known = new Map();
    let timer, start, swallow = false;
    const bar = document.createElement('section');
    bar.className = 'folderShelf';
    search.after(bar);
    const active = () => folders.find(folder => folder.id === current);
    function index() {
        members = new Set(active()?.members);
        assigned = current === 'none' ? new Set(folders.flatMap(f => f.members)) : new Set();
    }
    function persist() { storage().setItem(storageKey, JSON.stringify(folders)); }
    function tile(folder) {
        const covers = [];
        let count = 0;
        for (const avatar of folder.members) {
            if (!known.has(avatar)) continue;
            count++;
            if (covers.length < 3) covers.push(`<img src="${escape(thumbnail(avatar))}" loading="lazy" decoding="async" draggable="false" alt="">`);
        }
        return `<div class="folderTile" data-folder="${escape(folder.id)}"><button class="folderOpen" type="button"><span class="folderArt" aria-hidden="true"><span class="folderBack"></span><span class="folderStack">${covers.join('')}</span><span class="folderPocket"></span></span><span class="folderCaption"><b>${escape(folder.name)}</b><small>${count} 张</small></span></button><button class="folderCross" data-drop aria-label="删除文件夹 ${escape(folder.name)}">×</button></div>`;
    }
    function render() {
        const folder = active();
        const list = !current ? folders.slice(0, visibleCount) : [];
        album.classList.toggle('folderEditing', editing);
        bar.innerHTML = `<div class="folderToolbar">${current ? '<button data-back aria-label="返回角色相册">‹ 相册</button>' : ''}<strong>${escape(folder?.name || (current ? '未归类' : '文件夹'))}</strong>${editing ? '<button data-done>完成</button>' : current==='none' ? '' : `<button class="folderPlus" data-plus aria-label="${folder?'添加角色':'新建文件夹'}">＋</button>`}</div>` +
            (list.length ? `<div class="folderGrid">${list.map(tile).join('')}</div>` : '') +
            (!current ? `${folders.length>visibleCount?'<button class="folderMore" data-more>更多文件夹</button>':''}<div class="folderToolbar folderAll"><strong>全部角色</strong><button data-loose>未归类 ›</button></div>` : '');
        if (!current && list.length && !editing) bar.querySelector('.folderGrid').setAttribute('aria-label','长按文件夹可删除');
    }
    function navigate(id) {
        current=id; editing=false; search.querySelector('input').value=''; index(); render(); filter(); album.scrollTop=0;
    }
    function create() {
        sheet('新建文件夹','<form class="tideControls" id="newFolder"><input maxlength="50" aria-label="文件夹名称" placeholder="文件夹名称" required><button>创建</button></form>');
        const form=document.getElementById('newFolder'), input=form.querySelector('input');
        input.oninput=()=>input.setCustomValidity('');
        form.onsubmit=e=>{
            e.preventDefault(); const name=input.value.trim();
            if(!name || folders.some(f=>f.name===name)){input.setCustomValidity('请输入未使用的文件夹名称');input.reportValidity();return;}
            const id=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);
            folders.push({id,name,members:[]}); persist(); navigate(id); pick();
        };
    }
    function pick() {
        const folder=active(); if(!folder)return;
        const selected = new Set();
        let cursor = 0, query = '';
        sheet('添加角色', `<label class="search"><input id="pickSearch" aria-label="搜索可添加角色" placeholder="搜索角色"></label>
            <div class="pickScroll"><div id="pickRows"></div><button class="folderMore" id="pickMore">显示更多</button></div>
            <footer class="pickFooter"><button type="button" id="pickSave" disabled>确定加入</button></footer>`);
        const rows = document.getElementById('pickRows');
        const more = document.getElementById('pickMore');
        const save = document.getElementById('pickSave');
        function batch() {
            const slice = [];
            while (cursor < entries.length && slice.length < pageSize) {
                const {ch} = entries[cursor++];
                if (!members.has(ch.avatar) && (!query || ch.name?.toLocaleLowerCase().includes(query))) slice.push(ch);
            }
            rows.insertAdjacentHTML('beforeend', slice.map(ch=>`<label class="tideChoice"><input type="checkbox" value="${escape(ch.avatar)}" ${selected.has(ch.avatar)?'checked':''}>${escape(ch.name)}</label>`).join(''));
            more.hidden = cursor >= entries.length;
            if (!rows.childElementCount) rows.textContent = query ? '没有匹配的角色' : '没有可添加的角色';
        }
        document.getElementById('pickSearch').oninput = e => {
            query = e.target.value.trim().toLocaleLowerCase();
            cursor = 0;
            rows.replaceChildren();
            rows.parentElement.scrollTop = 0;
            batch();
        };
        rows.onchange = e => {
            const el = e.target;
            if (el.checked) selected.add(el.value); else selected.delete(el.value);
            save.disabled = !selected.size;
            save.textContent = selected.size ? `确定加入（${selected.size}）` : '确定加入';
        };
        more.onclick = batch;
        save.onclick = () => {
            for (const avatar of selected) folder.members.push(avatar);
            persist(); index(); render(); filter(); close();
        };
        batch();
    }
    function confirmFolder(id){
        const folder=folders.find(f=>f.id===id);if(!folder)return;
        sheet('删除文件夹',`<p>删除「${escape(folder.name)}」？角色和聊天记录会保留。</p><div class="tideControls"><button data-close>取消</button><button id="confirmFolderDrop">删除文件夹</button></div>`);
        document.getElementById('confirmFolderDrop').onclick=()=>{folders=folders.filter(f=>f.id!==id);persist();close();editing=false;index();render()};
    }
    function edit(value) {editing=value;album.classList.toggle('folderEditing',value);render();}
    function eligible(el){return current && current!=='none' ? el.closest('.star-flip-card,.albumSmallCard') : !current && el.closest('.folderTile');}
    function cancel(){clearTimeout(timer);start=null;}
    album.addEventListener('pointerdown',e=>{
        cancel();swallow=false;
        if(editing||!e.isPrimary||e.button!==0||!eligible(e.target)||e.target.closest('.star-enter,button.folderCross'))return;
        start={x:e.clientX,y:e.clientY};timer=setTimeout(()=>{start=null;swallow=true;edit(true)},500);
    },{passive:true});
    album.addEventListener('pointermove',e=>{if(start && Math.hypot(e.clientX-start.x,e.clientY-start.y)>8)cancel()},{passive:true});
    for(const event of ['pointerup','pointercancel','pointerleave','scroll'])album.addEventListener(event,cancel,{passive:true});
    album.addEventListener('contextmenu',e=>{if(eligible(e.target)){e.preventDefault();cancel();swallow=true;edit(true)}});
    album.addEventListener('keydown',e=>{if(e.key==='Delete' && eligible(e.target)){e.preventDefault();edit(true)}else if(editing && e.key==='Escape'){e.stopPropagation();edit(false)}},true);
    album.addEventListener('click',e=>{
        const el=e.target;
        if(swallow && e.detail){swallow=false;e.preventDefault();e.stopImmediatePropagation();return;}
        if(el.closest('[data-drop]'))confirmFolder(el.closest('[data-folder]').dataset.folder);
        else if(el.closest('[data-remove-member]')){
            const folder=active(), avatar=el.closest('[data-avatar]').dataset.avatar;
            folder.members=folder.members.filter(a=>a!==avatar);persist();members.delete(avatar);filter();if(!members.size)edit(false);
        }else if(editing && eligible(el)){ /* Edit mode consumes card taps. */ }
        else if(el.closest('.folderOpen'))navigate(el.closest('[data-folder]').dataset.folder);
        else if(el.closest('[data-back]'))navigate('');
        else if(el.closest('[data-plus]'))current?pick():create();
        else if(el.closest('[data-loose]'))navigate('none');
        else if(el.closest('[data-more]')){visibleCount+=pageSize;render();}
        else if(el.closest('[data-done]'))edit(false);
        else return;
        e.preventDefault();e.stopImmediatePropagation();
    },true);
    return {
        enter(list){entries=list;known=new Map(list.map(({ch})=>[ch.avatar,ch]));try{folders=JSON.parse(storage().getItem(storageKey))||[]}catch{folders=[]}if(!active()&&current!=='none')current='';index();render()},
        leave(){cancel();swallow=editing=false;album.classList.remove('folderEditing');entries=[];known.clear();folders=[];members.clear();assigned.clear();bar.replaceChildren()},
        matches(avatar){return current==='none'?!assigned.has(avatar):!current||members.has(avatar)},
        decorate(cards){if(!active())return;for(const card of cards){const x=document.createElement('button');x.className='folderCross';x.dataset.removeMember='';x.textContent='×';x.ariaLabel=`从文件夹移除${known.get(card.dataset.avatar)?.name||'角色'}`;card.append(x)}}
    };
}
