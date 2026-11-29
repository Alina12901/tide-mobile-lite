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
    $('#resetLayers').onclick = () => { host.tideStyle.resetLayers(); appearance(); layerPanel(); };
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
