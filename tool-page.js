// Keep the live controls in their original DOM: delegated events, plugins, file
// pickers and dialogs continue to use the same document and the same state.
let session=null;

function closeNativeDrawer(panel) {
    const icon = panel.parentElement.querySelector(':scope > .drawer-toggle .drawer-icon');
    panel.classList.replace('openDrawer', 'closedDrawer');
    icon?.classList.replace('openIcon', 'closedIcon');
}
export function closeTool(){session?.close()}
export async function openTool({id,label,scope,book,characterAvatar,extensionSettings,back}){
    if(session)return;
    const drawer=document.getElementById(id),panel=drawer?.querySelector(':scope > .drawer-content'),toggle=drawer?.querySelector(':scope > .drawer-toggle');
    if(!toggle||!panel)throw Error('这个版本的酒馆没有提供此面板。');
    const root=document.documentElement, head=document.createElement('header');
    head.id='tide-tool-head';head.innerHTML='<button type="button" class="tide-back" aria-label="返回上一页"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14.5 5-7 7 7 7"/></svg></button><div><small></small><b></b></div>';
    head.querySelector('small').textContent=scope||'人间清欢　/　WORKSPACE';head.querySelector('b').textContent=label;
    for(const type of ['click','pointerdown','mousedown','touchstart','touchend'])head.addEventListener(type,e=>e.stopPropagation());
    const ret = head.querySelector('.tide-back');
    const intro=document.createElement('div');
    intro.className='tide-tool-intro';
    const descriptions={
        'sys-settings-button':['当前连接',()=>document.querySelector('#main_api option:checked')?.textContent],
        'ai-config-button':['当前预设',()=>SillyTavern.getContext().getPresetManager?.()?.getSelectedPresetName?.()],
        'WI-SP-button':['当前书目',()=>document.querySelector('#world_editor_select option:checked')?.textContent],
    };
    const summary=descriptions[id];
    function refreshSummary(){
        if(!summary)return;
        intro.querySelector('b').textContent=summary[1]()?.trim() || '尚未选择';
    }
    if(summary){intro.innerHTML='<small></small><b></b>';intro.querySelector('small').textContent=summary[0];refreshSummary();panel.prepend(intro);panel.addEventListener('change',refreshSummary)}
    const wasOpen=panel.classList.contains('openDrawer'), prev=document.activeElement, scroll=panel.scrollTop;
    // The host mounts this menu outside its drawer. A touch on a format must
    // not dismiss the drawer before the host receives the subsequent click.
    const formats=id==='rightNavHolder' && document.getElementById('export_format_popup');
    const inside=e=>e.stopPropagation();
    if(formats)for(const name of ['touchstart','mousedown'])formats.addEventListener(name,inside);
    function releaseFormats(){
        if(!formats)return;
        for(const name of ['touchstart','mousedown'])formats.removeEventListener(name,inside);
        // Toggle through the host so its private open flag is reset as well.
        if(formats.getClientRects().length)panel.querySelector('#export_button')?.click();
    }
    let live=true,opened=false;
    function close(){if(!live)return;live=false;session=null;observer.disconnect();releaseFormats();intro.remove();panel.removeEventListener('change',refreshSummary);window.removeEventListener('keydown',esc,true);if(!wasOpen && panel.classList.contains('openDrawer'))closeNativeDrawer(panel);panel.scrollTop=scroll;delete panel.dataset.tidePage;delete drawer.dataset.tideTarget;delete root.dataset.tideTool;head.remove();back?.();if(prev?.isConnected)prev.focus?.({preventScroll:true})}
    function esc(e){if(e.key!=='Escape'||document.querySelector('dialog[open], .select2-container--open, #shadow_popup:not([style*="display: none"])')?.getClientRects().length)return;e.stopImmediatePropagation();e.preventDefault();close()}
    const observer=new MutationObserver(()=>{if(panel.classList.contains('openDrawer'))opened=true;else if(opened)close()});observer.observe(panel,{attributes:true,attributeFilter:['class']});
    session={close};ret.onclick=close;window.addEventListener('keydown',esc,true);root.dataset.tideTool='';drawer.dataset.tideTarget='';panel.dataset.tidePage='';document.body.append(head);
    try {
        const {doNavbarIconClick} = await import('/script.js');
        if (!live) return;
        if (!panel.classList.contains('openDrawer')) {
            // The host normally waits for other drawers to animate out before
            // toggling the target. Settle those drawers first to avoid a stale toggle.
            for (const other of document.querySelectorAll('#top-settings-holder .drawer > .drawer-content.openDrawer:not(.pinnedOpen)')) {
                if (other !== panel) closeNativeDrawer(other);
            }
            await doNavbarIconClick.call(toggle);
        }
        if (!live) return;
        if (!panel.classList.contains('openDrawer')) throw Error('面板未能打开，请重试。');
        opened = true;
        if (extensionSettings) {
            const {heading, content} = extensionSettings;
            if (!panel.contains(heading) || !panel.contains(content)) throw Error('这个扩展的设置面板已不可用。');
            const animation = window.jQuery?.(content);
            animation?.finish();
            if (getComputedStyle(content).display === 'none') {
                heading.click();
                animation?.finish();
            }
            panel.scrollTop += heading.getBoundingClientRect().top - panel.getBoundingClientRect().top - 12;
        }
        if (characterAvatar !== undefined) {
            const ctx = SillyTavern.getContext();
            const {isGenerating, select_selected_character, setCharacterId} = await import('/script.js');
            const id = ctx.characters.findIndex(card => card?.avatar === characterAvatar);
            if (id < 0) throw Error('这张角色卡已不在酒馆角色库中。');
            await ctx.unshallowCharacter(String(id));
            if (!live) return;
            const current = SillyTavern.getContext();
            const card = current.characters[id];
            if (card?.avatar !== characterAvatar || card.shallow) throw Error('暂时无法读取角色，请重试。');
            if (current.groupId != null) {
                const group = current.groups.find(item => String(item.id) === String(current.groupId));
                if (!group?.members.includes(characterAvatar)) throw Error('这张卡已经不在当前群聊中。');
                if (isGenerating()) throw Error('请等群聊回复结束后再打开角色设定。');
                // The native group member editor also sets the character ID for card edits.
                setCharacterId(String(id));
                select_selected_character(String(id));
            } else {
                if (String(current.characterId) !== String(id)) throw Error('当前角色已切换，请重新打开查看设定。');
                const selectedButton = panel.querySelector('#rm_button_selected_ch');
                if (!selectedButton) throw Error('这个版本的酒馆没有提供当前角色入口。');
                selectedButton.click();
            }
            panel.scrollTop = 0;
        }
        if(book){const wi=await import('/scripts/world-info.js');if(!live)return;if(!wi.world_names?.includes(book))throw Error('这本书已不在酒馆书架上。');wi.reloadEditor(book,true);refreshSummary()}head.tabIndex=-1;head.focus({preventScroll:true});
    }catch(err){close();throw err}
}
