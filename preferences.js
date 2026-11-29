let latestTideUpdate;
function updateIdentity() { return latestTideUpdate?.version || ('check-'+latestTideUpdate?.time); }
function drawVersionNotice() {
    const hero = $('#home .hero');
    if (!hero) return;
    $('#home .versionNotice')?.remove();
    if (!latestTideUpdate?.available || ctx().accountStorage.getItem('tide-snooze') === updateIdentity()) return;
    hero.insertAdjacentHTML('afterend', `<div class="glass tideControls versionNotice"><b>潮汐来信有新版本</b><button data-go="version-details">查看更新</button><button data-go="later">稍后</button></div>`);
}
window.applyTideUpdate = state => {
    latestTideUpdate = state;
    versionState = state.message;
    $('#right').toggleAttribute('data-update', state.available);
    drawVersionNotice();
};
function layerPanel() {
    const p = host.tideStyle.read();
    const choices = [['background','酒馆背景'],['font','聊天字体'],['colors','聊天配色'],['avatar','头像装饰']];
    pop('sheet','美化叠加设置','APPEARANCE', `<label class="tideChoice"><input type="checkbox" id="overlayToggle" ${p.overlay?'checked':''}>叠加其他美化</label>${choices.map(([key,name])=>`<label class="tideChoice"><input type="checkbox" data-layer-key="${key}" ${p[key]?'checked':''} ${p.overlay?'':'disabled'}>${name}</label>`).join('')}<div class="tideControls"><button id="resetLayers">恢复潮汐原生</button></div>`);
    $('#overlayToggle').onchange = e => { host.tideStyle.save({overlay:e.target.checked}); appearance(); layerPanel(); };
    for (const el of document.querySelectorAll('[data-layer-key]')) el.onchange = () => { host.tideStyle.save({[el.dataset.layerKey]:el.checked}); appearance(); };
    $('#resetLayers').onclick = () => { host.tideStyle.save(Object.fromEntries(['overlay',...choices.map(c=>c[0])].map(k=>[k,false]))); appearance(); layerPanel(); };
}
function readerPanel() {
    const style = host.tideStyle, p = style.read();
    pop('sheet','阅读设置','READING',`<label class="tideField">聊天字体<select id="readerFace"><option value="default">潮汐默认</option><option value="song">宋体</option><option value="system">系统字体</option></select></label><label class="tideField">字号 <input id="readerSize" type="range" min="12" max="28"><output id="sizeValue"></output></label><label class="tideField">行距 <input id="readerLine" type="range" min="1.2" max="2.4" step="0.1"><output id="lineValue"></output></label><p id="readerSample">潮声未歇，故事待续。<br>下一封信，会在月升时送达。</p><div class="tideControls"><button id="resetReader">恢复默认阅读设置</button></div>`);
    $('#readerFace').value=p.face; $('#readerSize').value=p.size; $('#readerLine').value=p.line;
    function preview() {
        const sample=$('#readerSample'), vars=parent.document.documentElement.style;
        sample.style.fontFamily=$('#readerFace').value==='default' ? (vars.getPropertyValue('--tide-layer-font') || 'system-ui,sans-serif') : vars.getPropertyValue('--tide-reader-face');
        sample.style.fontSize=($('#sizeValue').textContent=$('#readerSize').value+'px');
        sample.style.lineHeight=($('#lineValue').textContent=$('#readerLine').value);
    }
    for(const [id,key] of [['#readerFace','face'],['#readerSize','size'],['#readerLine','line']]) $(id).oninput=e=>{ style.save({[key]:e.target.value}); preview(); };
    $('#resetReader').onclick=()=>{style.save({face:'default',size:14,line:1.7});readerPanel()}; preview();
}
let currentFolder='all';
function loadFolders() {
    try {return JSON.parse(ctx().accountStorage.getItem('tide-folders-v2')) || [];} catch {return [];}
}
let folderList;
function folderMatches(avatar) {
    if(currentFolder==='all') return true;
    if(currentFolder==='none') return !folderList.some(f=>f.members.includes(avatar));
    return folderList.find(f=>f.id===currentFolder)?.members.includes(avatar);
}
function folderOptions() {return folderList.map(f=>`<option value="${safe(f.id)}">${safe(f.name)}</option>`).join('');}
function drawFolderBar() {
    folderList=loadFolders();
    if(!['all','none'].includes(currentFolder) && !folderList.some(f=>f.id===currentFolder)) currentFolder='all';
    $('#folderBar')?.remove();
    $('#searchLabel').insertAdjacentHTML('afterend',`<div id="folderBar" class="tideControls"><select aria-label="角色文件夹"><option value="all">全部角色</option><option value="none">未归类</option>${folderOptions()}</select><button>整理</button></div>`);
    const select=$('#folderBar select'); select.value=currentFolder;
    select.onchange=()=>{currentFolder=select.value;filterCards()}; $('#folderBar button').onclick=()=>organizeFolders();
}
function organizeFolders(target=currentFolder) {
    const selected=folderList.find(f=>f.id===target) || folderList[0];
    pop('sheet','整理角色','ALBUM',`<form class="tideControls" id="folderCreate"><input aria-label="新文件夹名称" maxlength="50" required placeholder="新文件夹名称"><button>新建</button></form>` + (selected ? `<div class="tideControls"><select id="folderTarget" aria-label="要整理的文件夹">${folderOptions()}</select><button id="dropFolder">删除文件夹</button></div><div class="tideControls"><button id="saveMembers">保存勾选角色</button></div><div id="memberChoices">${available.map(({ch},i)=>`<label class="tideChoice"><input type="checkbox" value="${i}" ${selected.members.includes(ch.avatar)?'checked':''}>${safe(ch.name)}</label>`).join('')}</div>` : ''));
    const persist=()=>{ctx().accountStorage.setItem('tide-folders-v2',JSON.stringify(folderList));drawFolderBar();filterCards()};
    $('#folderCreate').onsubmit=e=>{e.preventDefault();const input=e.target.querySelector('input'),name=input.value.trim();if(!name||folderList.some(f=>f.name===name)){input.setCustomValidity('请输入未使用的文件夹名称');input.reportValidity();input.oninput=()=>input.setCustomValidity('');return;}const id=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);folderList.push({id,name,members:[]});persist();organizeFolders(id)};
    if(!selected)return;
    $('#folderTarget').value=selected.id; $('#folderTarget').onchange=e=>organizeFolders(e.target.value);
    $('#saveMembers').onclick=()=>{selected.members=Array.from(document.querySelectorAll('#memberChoices input:checked'),el=>available[Number(el.value)].ch.avatar);persist();closePanel()};
    $('#dropFolder').onclick=()=>{pop('sheet','删除文件夹','ALBUM',`<p>删除「${safe(selected.name)}」？角色卡和聊天会保留。</p><div class="tideControls"><button id="keepFolder">取消</button><button id="confirmDrop">删除</button></div>`);$('#keepFolder').onclick=()=>organizeFolders(selected.id);$('#confirmDrop').onclick=()=>{folderList=folderList.filter(f=>f.id!==selected.id);persist();organizeFolders()}};
}
