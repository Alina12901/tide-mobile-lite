// Tide floor labels use Tavern's zero-based mesid; no chat data is changed.
export function mountFloors(ctx, root) {
    const menu=document.getElementById('extensionsMenu'), chat=document.getElementById('chat');
    if(!menu||!chat)return;
    const storage=()=>ctx().accountStorage, key='tide-floor-visible';
    const active=()=>root.matches('[data-tide-reading],[data-tide-host-chat]');
    const row=document.createElement('div');row.id='tide-floor-menu';
    row.innerHTML='<button type="button" class="list-group-item flex-container flexGap5" data-find><i class="fa-solid fa-magnifying-glass extensionsMenuExtensionButton" aria-hidden="true"></i><span>查找楼层</span></button><label class="list-group-item flex-container flexGap5"><input type="checkbox" data-visible><span>显示楼层号</span></label>';
    menu.append(row);
    const toggle=row.querySelector('[data-visible]');
    function sync(){const visible=storage().getItem(key)!=='0';toggle.checked=visible;root.toggleAttribute('data-tide-floors',active()&&visible);row.hidden=!active()}
    toggle.onchange=()=>{storage().setItem(key,toggle.checked?'1':'0');sync()};
    const dialog=document.createElement('dialog');dialog.id='tide-floor-dialog';
    dialog.innerHTML='<form><div class="tide-floor-title"><b>跳转到楼层</b><button type="button" data-close aria-label="关闭">×</button></div><p>输入消息末尾的 # 数字，第一条消息是 #0。</p><div class="tide-floor-actions"><input type="number" min="0" step="1" inputmode="numeric" required aria-label="楼层数字" placeholder="例如：12"><button type="submit">跳转</button></div><p data-status role="status"></p></form>';
    document.body.append(dialog);const input=dialog.querySelector('input'),status=dialog.querySelector('[data-status]'),form=dialog.querySelector('form'),submit=form.querySelector('[type=submit]');
    row.querySelector('[data-find]').onclick=()=>{status.textContent='';input.value='';dialog.showModal();input.focus()};
    dialog.querySelector('[data-close]').onclick=()=>dialog.close();
    form.onsubmit=async e=>{e.preventDefault();if(submit.disabled)return;const value=input.value.trim(),n=Number(value),c=ctx(),messages=c.chat,id=c.chatId,group=c.groupId;
        if(!/^\d+$/.test(value)||!Number.isSafeInteger(n)||n>=messages.length){status.textContent=`没有这个楼层，请输入 0–${Math.max(0,messages.length-1)}。`;return}
        submit.disabled=true;input.disabled=true;status.textContent='正在查找…';
        try{const core=await import('/script.js');let target=chat.querySelector(`:scope > .mes[mesid="${n}"]`);
            while(!target){if(!active()||ctx().chat!==messages||ctx().chatId!==id||ctx().groupId!==group)throw Error('聊天已切换，请重新查找。');
                const first=chat.querySelector(':scope > .mes[mesid]');const current=Number(first?.getAttribute('mesid'));if(!first||!Number.isInteger(current)||current<=n)throw Error('未找到该楼层，请重试。');
                await core.showMoreMessages(Math.min(100,current-n));await new Promise(resolve=>requestAnimationFrame(resolve));
                const next=chat.querySelector(':scope > .mes[mesid]');if(!next||Number(next.getAttribute('mesid'))>=current)throw Error('加载历史消息失败，请重试。');
                target=chat.querySelector(`:scope > .mes[mesid="${n}"]`);
            }
            if(!active()||ctx().chat!==messages||ctx().chatId!==id||ctx().groupId!==group)throw Error('聊天已切换，请重新查找。');
            dialog.close();target.scrollIntoView({block:'center',behavior:'smooth'});target.classList.remove('tide-floor-highlight');void target.offsetWidth;target.classList.add('tide-floor-highlight');setTimeout(()=>target.classList.remove('tide-floor-highlight'),1800);
        }catch(err){status.textContent=err.message||'查找失败，请重试。'}finally{submit.disabled=false;input.disabled=false}
    };
    return {sync};
}
