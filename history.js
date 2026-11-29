// Mounted only when the full archive is opened. Home keeps its short list.
export async function mountHistory(box,{ctx,noteOf,host,afterDelete,safe,alive}) {
    const q=s=>box.querySelector(s), batch=30;
    box.innerHTML=`<input class="history-search" type="search" aria-label="搜索聊天记录" placeholder="搜索角色、群聊或会话名"><p class="hint" role="status"></p><div class="glass history-list"></div><button class="tool" data-more hidden>显示更多</button>`;
    const search=q('input'),list=q('.history-list'),status=q('[role=status]'),more=q('[data-more]');
    let records=[],limit=batch,confirming=null,busy=false;
    const trash='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 10v7m4-7v7"/></svg>';
    function draw() {
        const term=search.value.trim().toLowerCase(), hits=records.filter(r=>(r.name+' '+r.file).toLowerCase().includes(term));
        status.textContent=term?`找到 ${hits.length} 条 · 共 ${records.length} 条`:`共 ${records.length} 条聊天记录`;
        list.innerHTML=hits.slice(0,limit).map(r=>`<div class="history-row"><button class="listing" data-open="${r.id}"><span class="rinfo"><b>${safe(r.name)}</b><small>${safe(r.file)}</small></span></button><button class="icon" data-trash="${r.id}" aria-label="删除 ${safe(r.name)} 的 ${safe(r.file)}">${trash}</button>${confirming===r?`<div class="history-confirm">删除「${safe(r.file)}」的整段聊天？无法撤销，不影响角色卡。<div><button data-no>取消</button><button data-yes>确认删除</button></div></div>`:''}</div>`).join('')||'<p class="blank">没有符合条件的聊天记录</p>';
        more.hidden=hits.length<=limit;
    }
    async function load(){
        status.textContent='正在读取全部记录…';
        try {
            const res=await fetch('/api/chats/recent',{method:'POST',headers:ctx().getRequestHeaders(),body:JSON.stringify({pinned:[]})});
            if(!res.ok)throw Error(); const data=await res.json(); if(!alive())return;
            records=data.map((a,id)=>{const file=a.file_id||a.file_name?.replace(/\.jsonl$/,'');if(!file)return null;const r=noteOf(a)||(!a.group&&!a.avatar?{root:true,name:'独立聊天',file}:null);return r?{...r,id}:null}).filter(Boolean); draw();
        }catch{if(alive()){status.textContent='读取失败，请重试。';list.innerHTML='<button class="tool" data-retry>重新读取</button>'}}
    }
    search.oninput=()=>{confirming=null;limit=batch;draw()};more.onclick=()=>{limit+=batch;draw()};
    list.onclick=async e=>{
        const b=e.target.closest('button');if(!b||busy)return;
        if(b.hasAttribute('data-retry'))return load();
        if(b.hasAttribute('data-no')){confirming=null;return draw()}
        const r=records.find(r=>r.id===Number(b.dataset.trash??b.dataset.open));
        if(b.hasAttribute('data-trash')&&r){confirming=r;draw();return}
        busy=true;search.disabled=more.disabled=true;list.inert=true;
        try {
            if(b.hasAttribute('data-yes')&&confirming){const target=confirming;await host.removeHistory(target);records=records.filter(x=>x!==target);afterDelete(target);confirming=null;if(alive()){draw();status.textContent=`已删除 · 剩余 ${records.length} 条`}}
            else if(r?.root){const res=await fetch('/api/chats/get',{method:'POST',headers:ctx().getRequestHeaders(),body:JSON.stringify({avatar_url:'',file_name:r.file})});if(!res.ok)throw Error('读取失败');const data=await res.json();if(!Array.isArray(data))throw Error('读取失败');if(alive()){list.innerHTML='<button class="tool" data-back>‹ 返回记录列表</button>'+data.filter(x=>typeof x.mes==='string').map(x=>`<p><b>${safe(x.name||'')}</b><br>${safe(x.mes)}</p>`).join('');q('[data-back]').onclick=e=>{e.stopPropagation();draw()};status.textContent=r.file;more.hidden=true}}
            else if(r)await host.open(r);
        }catch(err){if(alive())status.textContent=err.message||'操作失败，请重试。'}finally{busy=false;search.disabled=more.disabled=false;list.inert=false}
    };
    await load();
}
