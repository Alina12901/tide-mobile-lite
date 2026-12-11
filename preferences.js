let latestTideUpdate;
function updateIdentity() { return latestTideUpdate?.version || ('check-'+latestTideUpdate?.time); }
function drawVersionNotice() {
    const hero = $('#home .hero');
    if (!hero) return;
    $('#home .versionNotice')?.remove();
    if (!latestTideUpdate?.available || ctx().accountStorage.getItem('tide-snooze') === updateIdentity()) return;
    hero.insertAdjacentHTML('afterend', `<div class="glass tideControls versionNotice"><b>${latestTideUpdate.phase==='ready'?'更新已下载':'潮汐来信有新版本'}</b><button data-go="version-details">查看更新</button><button data-go="later">稍后</button></div>`);
}
function renderInstallButton() {
    const button = $('[data-install-tide]');
    if (!button) return;
    button.hidden = !latestTideUpdate?.action;
    button.textContent = latestTideUpdate?.action || '';
    button.disabled = latestTideUpdate?.phase === 'installing';
    button.onclick = () => host.updateAction();
}
window.applyTideUpdate = state => {
    latestTideUpdate = state;
    versionState = state.message;
    const status = $('[data-update-status]');
    if (status) status.textContent = versionState;
    renderInstallButton();
    $('#right').toggleAttribute('data-update', state.available);
    drawVersionNotice();
};
function layerPanel() {
    const p = host.tideStyle.read();
    const choices = [['font','聊天字体'],['colors','聊天配色'],['hostChat','聊天区使用酒馆美化']];
    pop('sheet','美化叠加设置','APPEARANCE', `<p class="hint" role="status">${p.overlay?'当前：叠加酒馆主题':'当前：潮汐原生'}</p><label class="tideChoice"><input type="checkbox" id="overlayToggle" ${p.overlay?'checked':''}>叠加其他美化</label>${choices.map(([key,name])=>`<label class="tideChoice"><input type="checkbox" data-layer-key="${key}" ${p[key]?'checked':''} ${p.overlay && (key==='hostChat'||!p.hostChat)?'':'disabled'}>${name}</label>`).join('')}<div class="tideControls"><button id="resetLayers">恢复潮汐原生</button></div>`);
    $('#overlayToggle').onchange = e => { host.tideStyle.save({overlay:e.target.checked}); appearance(); layerPanel(); };
    for (const el of document.querySelectorAll('[data-layer-key]')) el.onchange = () => { host.tideStyle.save({[el.dataset.layerKey]:el.checked}); appearance(); if(el.dataset.layerKey==='hostChat')layerPanel(); };
    $('#resetLayers').onclick = () => { host.tideStyle.resetLayers();host.surface.reset(); appearance(); layerPanel(); };
}
function readerPanel() {
    const style = host.tideStyle, p = style.read();
    pop('sheet','阅读设置','READING',`<label class="tideField">聊天字体<select id="readerFace"><option value="default">潮汐默认</option><option value="song">宋体</option><option value="system">系统字体</option></select></label><label class="tideField">字号 <input id="readerSize" type="range" min="12" max="28"><output id="sizeValue"></output></label><label class="tideField">行距 <input id="readerLine" type="range" min="1.2" max="2.4" step="0.1"><output id="lineValue"></output></label><p id="readerSample">潮声未歇，故事待续。<br>下一封信，会在月升时送达。</p><div class="tideControls"><button id="resetReader">恢复默认阅读设置</button></div>`);
    $('#readerFace').value=p.face; $('#readerSize').value=p.size; $('#readerLine').value=p.line;
    const surface=host.surface,v=surface.read();
    mountDialogueColors(surface,v);
    const counts = host.messageCounts.read();
    $('#readerSample').insertAdjacentHTML('beforebegin', `
        <label class="tideChoice"><input type="checkbox" id="showMessageChars"> 正文末尾显示字数</label>
        <label class="tideChoice"><input type="checkbox" id="showMessageTokens"> 模型回复末尾显示 Token 数</label>`);
    for (const [id, key] of [['#showMessageChars', 'chars'], ['#showMessageTokens', 'tokens']]) {
        const checkbox = $(id);
        checkbox.checked = counts[key];
        checkbox.onchange = () => host.messageCounts.save({[key]:checkbox.checked});
    }
    $('#readerSample').insertAdjacentHTML('beforebegin',`
        <div class="tideControls">
            <button type="button" id="surfaceLoad">浏览背景图库</button>
            <button type="button" id="surfaceUpload">从手机相册上传</button>
            <button type="button" id="surfaceWallReset">使用主题默认背景</button>
        </div>
        <input id="wallFile" type="file" accept="image/*" hidden>
        <div id="wallGrid" class="wall-grid"></div><small id="wallStatus" role="status"></small>
        <label class="tideField">遮罩透明度<input id="surfaceOpacity" type="range" min="0" max="100"><output></output></label>
        <label class="tideField">文字阴影<select id="surfaceShadow"><option value="theme">跟随主题</option><option value="light">浅色光晕</option><option value="dark">深色阴影</option><option value="off">无阴影</option></select></label>
        <label class="tideField">聊天宽度<select id="surfaceWidth"><option value="0">自适应／跟随主题</option><option value="75">75%</option><option value="90">90%</option><option value="100">全宽</option></select></label>`);
    const load=$('#surfaceLoad'),op=$('#surfaceOpacity'),shadow=$('#surfaceShadow'),width=$('#surfaceWidth');
    const grid=$('#wallGrid'),status=$('#wallStatus'),file=$('#wallFile'),upload=$('#surfaceUpload'),wallReset=$('#surfaceWallReset');
    let wallRequest = 0;
    const panelIsOpen = () => grid.isConnected && layer === '阅读设置' && !$('#shade').hidden;
    function showWall(name, label = name, legacyOpacity = -1) {
        status.textContent = label || '当前背景：跟随主题';
        wallReset.disabled = !name && legacyOpacity < 0;
    }
    function chooseWall(name, label) {
        wallRequest++;
        surface.save({wall:name,opacity:-1});
        showWall(name,label);
        grid.replaceChildren();
    }
    showWall(v.wall,v.wall,v.opacity);
    wallReset.onclick = () => chooseWall('');
    shadow.value=v.shadow; width.value=v.width;
    shadow.closest('label').insertAdjacentHTML('afterend',`<label class="tideChoice"><input id="clearColorShadow" type="checkbox" ${v.clearColorShadow?'checked':''}>彩色字去阴影</label>`);
    $('#clearColorShadow').onchange=e=>surface.save({clearColorShadow:e.target.checked});
    $('#clearColorShadow').closest('label').insertAdjacentHTML('afterend',`<label class="tideChoice"><input id="autoContrast" type="checkbox" ${v.autoContrast?'checked':''}>增强普通正文对比度</label><small>阴影和对比度只调整普通正文；小手机、插件面板和嵌入组件保留自己的外观。</small>`);
    $('#autoContrast').onchange=e=>surface.save({autoContrast:e.target.checked});
    load.onclick=async()=>{
        load.disabled=true;
        const request = ++wallRequest;
        try {
            const names=[...new Set(await surface.images())];
            if (!panelIsOpen() || request !== wallRequest) return;
            grid.replaceChildren();
            let offset = 0;
            function appendBatch() {
                for (const name of names.slice(offset,offset+24)) {
                    const button=document.createElement('button'), image=new Image();
                    image.loading='lazy'; image.decoding='async'; image.src=ctx().getThumbnailUrl('bg',name); image.alt=name;
                    button.title=name;
                    button.append(image);
                    button.onclick=()=>chooseWall(name);
                    grid.append(button);
                }
                offset+=24;
                if (offset<names.length) {
                    const more=document.createElement('button');
                    more.textContent='更多';
                    more.onclick=()=>{more.remove();appendBatch();};
                    grid.append(more);
                }
            }
            appendBatch();
        } catch {
            if (panelIsOpen() && request === wallRequest) status.textContent='图库读取失败，请重试';
        } finally { load.disabled=false; }
    };
    upload.onclick=()=>file.click();
    file.onchange=async()=>{
        const photo=file.files[0];
        if (!photo) return;
        const request=++wallRequest;
        upload.disabled=true;
        status.textContent='上传中…';
        try {
            const name=await surface.upload(photo);
            if (panelIsOpen() && request === wallRequest) chooseWall(name,'已应用：'+photo.name);
        } catch {
            if (panelIsOpen() && request === wallRequest) status.textContent='上传失败，请检查连接，或选择 JPG、PNG、WebP 图片重试。';
        } finally {
            upload.disabled=false;
            file.value='';
        }
    };
    const paper = document.documentElement.dataset.skin === 'paper';
    const usesHostChat = p.overlay && p.hostChat;
    const themeTransparency = usesHostChat || host.appearance() ? 50 : paper ? 48 : 22;
    op.value=v.transparency>=0?v.transparency:themeTransparency;
    width.onchange=()=>surface.save({width:Number(width.value)});
    op.closest('label').insertAdjacentHTML('afterend','<label class="tideField">背景模糊度<input id="surfaceBlur" type="range" min="0" max="12" step="1"><output></output></label><small>遮罩透明度控制明暗；背景模糊度为 0 时完全清晰，只调整背景。</small>');
    const blur=$('#surfaceBlur'),bg=parent.document.getElementById('bg1');
    const inheritedBlur = usesHostChat
        ? Number(bg && parent.getComputedStyle(bg).filter.match(/blur\(([\d.]+)px\)/)?.[1] || 0)
        : paper && !v.wall ? 0 : parent.document.documentElement.hasAttribute('data-tide-portrait') ? 8 : 0;
    blur.value=v.blur>=0?v.blur:inheritedBlur;
    const opacityLabel=()=>op.nextElementSibling.textContent=op.value+'%';
    const blurLabel=()=>blur.nextElementSibling.textContent=blur.value==='0'?'0 · 清晰':blur.value+' px';
    if (v.transparency < 0) op.nextElementSibling.textContent=paper && !usesHostChat ? `${themeTransparency}% · 跟随主题` : '跟随主题'; else opacityLabel();
    if (v.blur < 0) blur.nextElementSibling.textContent='跟随主题'; else blurLabel();
    op.oninput=()=>{opacityLabel();surface.previewBackground({transparency:Number(op.value)});};
    blur.oninput=()=>{blurLabel();surface.previewBackground({blur:Number(blur.value)});};
    op.onchange=()=>surface.save({transparency:Number(op.value)});
    blur.onchange=()=>surface.save({blur:Number(blur.value)});
    shadow.onchange=()=>{surface.save({shadow:shadow.value});preview();};
    function preview() {
        const sample=$('#readerSample'), vars=parent.document.documentElement.style;
        sample.style.fontFamily=vars.getPropertyValue('--tide-reader-face') || (paper && !usesHostChat ? 'TideSong,serif' : 'system-ui,sans-serif');
        sample.style.fontSize=($('#sizeValue').textContent=$('#readerSize').value+'px');
        sample.style.textShadow=shadow.value==='theme'?'':vars.getPropertyValue('--tide-text-shadow');
        sample.style.lineHeight=($('#lineValue').textContent=$('#readerLine').value);
    }
    for(const [id,key] of [['#readerFace','face'],['#readerSize','size'],['#readerLine','line']]) $(id).oninput=e=>{ style.save({[key]:e.target.value}); preview(); };
    $('#resetReader').onclick=()=>{
        host.messageCounts.save({chars:false,tokens:false});
        style.save({face:'default',size:14,line:1.7});
        surface.reset();
        readerPanel();
    };
    preview();
}
function mountDialogueColors(surface,v){
    const initial=document.documentElement.dataset.skin==='paper'?'paper':document.documentElement.dataset.mode==='night'?'night':'day';
    const box=document.createElement('section');box.id='dialogueColors';box.textContent='正在打开配色卡…';$('#readerSample').before(box);
    import('./dialogue-picker.js').then(({mountDialoguePicker})=>{if(box.isConnected)mountDialoguePicker(box,{surface,initial,prefs:v,identity:()=>{const c=ctx();return c.groupId!=null?'g:'+c.groupId:c.characters[c.characterId]?.avatar}})}).catch(()=>{if(box.isConnected)box.textContent='配色卡加载失败，请重新打开阅读设置。'});
}
