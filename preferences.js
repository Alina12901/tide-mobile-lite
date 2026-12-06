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
    $('#readerSample').insertAdjacentHTML('beforebegin',`<label class="tideField">当前角色背景<select id="surfaceWall"><option value="">跟随原外观</option></select></label><button id="surfaceLoad">从酒馆图库选择</button><label class="tideField">背景图片不透明度<input id="surfaceOpacity" type="range" min="0" max="100" value="${v.opacity<0?100:v.opacity}"><output></output></label><label class="tideField">文字阴影<select id="surfaceShadow"><option value="theme">跟随原外观</option><option value="light">浅色光晕</option><option value="dark">深色阴影</option><option value="off">无阴影</option></select></label><label class="tideField">聊天宽度<select id="surfaceWidth"><option value="0">自适应／跟随主题</option><option value="75">75%</option><option value="90">90%</option><option value="100">全宽</option></select></label><button id="surfaceReset">恢复当前角色默认外观</button>`);
    const wall=$('#surfaceWall'),load=$('#surfaceLoad'),op=$('#surfaceOpacity'),shadow=$('#surfaceShadow'),width=$('#surfaceWidth');
    wall.closest('label').remove();load.textContent='浏览背景图库';load.insertAdjacentHTML('afterend','<button id="surfaceUpload">从手机相册上传</button><input id="wallFile" type="file" accept="image/*" hidden><div id="wallGrid" class="wall-grid"></div><small id="wallStatus" role="status"></small>');
    const grid=$('#wallGrid'),status=$('#wallStatus'),file=$('#wallFile'),upload=$('#surfaceUpload');status.textContent=v.wall||'跟随原外观';shadow.value=v.shadow;width.value=v.width;
    shadow.closest('label').insertAdjacentHTML('afterend',`<label class="tideChoice"><input id="clearColorShadow" type="checkbox" ${v.clearColorShadow?'checked':''}>彩色字去阴影</label>`);
    $('#clearColorShadow').onchange=e=>surface.save({clearColorShadow:e.target.checked});
    $('#clearColorShadow').closest('label').insertAdjacentHTML('afterend',`<label class="tideChoice"><input id="autoContrast" type="checkbox" ${v.autoContrast?'checked':''}>增强普通正文对比度</label><small>阴影和对比度只调整普通正文；小手机、插件面板和嵌入组件保留自己的外观。</small>`);
    $('#autoContrast').onchange=e=>surface.save({autoContrast:e.target.checked});
    load.onclick=async()=>{load.disabled=true;try{const names=[...new Set(await surface.images())];if(!grid.isConnected)return;let start=0;grid.replaceChildren();function batch(){for(const name of names.slice(start,start+24)){const btn=document.createElement('button'),img=new Image();img.loading='lazy';img.decoding='async';img.src=ctx().getThumbnailUrl('bg',name);img.alt=name;btn.title=name;btn.append(img);btn.onclick=()=>{surface.save({wall:name});status.textContent=name;grid.replaceChildren()};grid.append(btn)}start+=24;if(start<names.length){const more=document.createElement('button');more.textContent='更多';more.onclick=()=>{more.remove();batch()};grid.append(more)}}batch();}catch{status.textContent='图库读取失败，请重试'}finally{load.disabled=false}};
    upload.onclick=()=>file.click();file.onchange=async()=>{const photo=file.files[0];if(!photo)return;upload.disabled=true;status.textContent='上传中…';try{const name=await surface.upload(photo);if(grid.isConnected){surface.save({wall:name});status.textContent='已应用：'+photo.name;grid.replaceChildren()}}catch{status.textContent='上传失败，请检查连接，或选择 JPG、PNG、WebP 图片重试。'}finally{upload.disabled=false;file.value=''}};
    op.parentElement.firstChild.textContent='遮罩透明度';op.value=v.transparency>=0?v.transparency:(!host.appearance()&&!(p.overlay&&p.hostChat)?22:50);
    wall.onchange=()=>surface.save({wall:wall.value});width.onchange=()=>surface.save({width:Number(width.value)});
    op.closest('label').insertAdjacentHTML('afterend','<label class="tideField">背景模糊度<input id="surfaceBlur" type="range" min="0" max="12" step="1"><output></output></label><small>遮罩透明度控制明暗；背景模糊度为 0 时完全清晰，只调整背景。</small>');
    const blur=$('#surfaceBlur'),bg=parent.document.getElementById('bg1');
    const inheritedBlur=bg?Number(parent.getComputedStyle(bg).filter.match(/blur\(([\d.]+)px\)/)?.[1]||0):0;
    blur.value=v.blur>=0?v.blur:inheritedBlur;
    const opacityLabel=()=>op.nextElementSibling.textContent=op.value+'%';
    const blurLabel=()=>blur.nextElementSibling.textContent=blur.value==='0'?'0 · 清晰':blur.value+' px';
    opacityLabel();blurLabel();
    op.oninput=()=>{opacityLabel();surface.previewBackground({transparency:Number(op.value)});};
    blur.oninput=()=>{blurLabel();surface.previewBackground({blur:Number(blur.value)});};
    op.onchange=()=>surface.save({transparency:Number(op.value)});
    blur.onchange=()=>surface.save({blur:Number(blur.value)});
    shadow.onchange=()=>{surface.save({shadow:shadow.value});preview();};$('#surfaceReset').onclick=()=>{surface.reset();readerPanel()};
    function preview() {
        const sample=$('#readerSample'), vars=parent.document.documentElement.style;
        sample.style.fontFamily=$('#readerFace').value==='default' ? (vars.getPropertyValue('--tide-layer-font') || 'system-ui,sans-serif') : vars.getPropertyValue('--tide-reader-face');
        sample.style.fontSize=($('#sizeValue').textContent=$('#readerSize').value+'px');
        sample.style.textShadow=shadow.value==='theme'?'':vars.getPropertyValue('--tide-text-shadow');
        sample.style.lineHeight=($('#lineValue').textContent=$('#readerLine').value);
    }
    for(const [id,key] of [['#readerFace','face'],['#readerSize','size'],['#readerLine','line']]) $(id).oninput=e=>{ style.save({[key]:e.target.value}); preview(); };
    $('#resetReader').onclick=()=>{style.save({face:'default',size:14,line:1.7});readerPanel()}; preview();
}
function mountDialogueColors(surface,v){
    const initial=document.documentElement.dataset.skin==='paper'?'paper':document.documentElement.dataset.mode==='night'?'night':'day';
    const box=document.createElement('section');box.id='dialogueColors';box.textContent='正在打开配色卡…';$('#readerSample').before(box);
    import('./dialogue-picker.js').then(({mountDialoguePicker})=>{if(box.isConnected)mountDialoguePicker(box,{surface,initial,prefs:v,identity:()=>{const c=ctx();return c.groupId!=null?'g:'+c.groupId:c.characters[c.characterId]?.avatar}})}).catch(()=>{if(box.isConnected)box.textContent='配色卡加载失败，请重新打开阅读设置。'});
}
