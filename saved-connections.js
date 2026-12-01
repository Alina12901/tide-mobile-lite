import {SlashCommandParser} from '/scripts/slash-commands/SlashCommandParser.js';
import {resolveSecretKey,secret_state,readSecretState,writeSecret} from '/scripts/secrets.js';

// Values go through native callbacks as arguments, never interpolated STscript.
const command=async(name,value='',extra={})=>{
    const fn=SlashCommandParser.commands[name]?.callback;
    if(!fn)throw Error('当前酒馆版本缺少连接切换接口，请先更新酒馆。');
    return String(await fn({quiet:'true',connect:'false',...extra},value)??'');
};
export function createConnections(ctx) {
    const key='tide_saved_connections';let busy=false,lastError='';
    const rows=()=>ctx().extensionSettings[key] ||= [];
    const commit=()=>ctx().saveSettingsDebounced();
    function stable(){const c=ctx(),s=c.chatCompletionSettings;return JSON.stringify([c.mainApi,s?.chat_completion_source,s?.custom_url,s?.reverse_proxy,resolveSecretKey(),activeId(resolveSecretKey())]);}
    function activeId(kind){return Array.isArray(secret_state[kind])?secret_state[kind].find(s=>s.active)?.id||'':''}
    async function snapshot(){
        const before=stable(),c=ctx(),s=c.chatCompletionSettings;
        // Proxy passwords stay with Tavern's own named proxy preset.
        const proxy=c.mainApi==='openai'&&s?.reverse_proxy?document.querySelector('#openai_proxy_preset')?.value||'':'';
        if(c.mainApi==='openai'&&s?.reverse_proxy && !proxy)throw Error('请先在酒馆里保存当前反代预设，再记住连接。');
        if(proxy){const {proxies}=await import('/scripts/openai.js');if(!proxies.some(p=>p.name===proxy&&p.url===s.reverse_proxy&&p.password===s.proxy_password))throw Error('当前反代有未保存的修改，请先保存酒馆反代预设。');}
        if(s?.custom_include_headers && s.chat_completion_source==='custom')throw Error('此连接使用自定义请求头，请通过酒馆连接预设保存。');
        const kind=resolveSecretKey(),secretId=activeId(kind);
        const api=await command('api'),url=await command('api-url'),model=await command('model');
        if(!api||before!==stable())throw Error('连接正在变化，请稍后再保存。');
        const proxyUrl=proxy?s.reverse_proxy:'';
        for(const endpoint of [url,proxyUrl])if(endpoint.startsWith('http')){const parsed=new URL(endpoint);if(parsed.username||parsed.password||parsed.search)throw Error('地址含登录信息或查询参数，请使用酒馆连接预设。');}
        return {api,url,model,secretKey:proxy?'':kind||'',secretId:proxy?'':secretId,proxy,proxyUrl};
    }
    async function remember(){if(busy)return;const snap=await snapshot();
        const signature=JSON.stringify(snap),existing=rows().find(r=>r.signature===signature);
        if(existing)return existing.id;
        const row={id:crypto.randomUUID(),...snap,signature};rows().push(row);commit();lastError='';return row.id;
    }
    async function rotate(kind,id){
        if(!kind)return;
        await readSecretState();
        if(!id||!Array.isArray(secret_state[kind])||!secret_state[kind].some(s=>s.id===id))throw Error('已保存的密钥不存在，请点「重新填写密钥」。');
        const r=await fetch('/api/secrets/rotate',{method:'POST',headers:ctx().getRequestHeaders(),body:JSON.stringify({key:kind,id})});
        if(!r.ok)throw Error('密钥切换失败，未继续切换连接。');
        await readSecretState();if(activeId(kind)!==id)throw Error('密钥切换未确认，请重试。');
    }
    async function apply(row){
        // Preflight all references before changing the endpoint.
        if(row.secretKey){await readSecretState();if(!secret_state[row.secretKey]?.some?.(s=>s.id===row.secretId))throw Error('已保存的密钥不存在，请重新填写。');}
        const {CONNECT_API_MAP}=await import('/scripts/slash-commands.js');
        const config=CONNECT_API_MAP[row.api];if(!config)throw Error('当前酒馆不支持这类接口。');
        const openai=await import('/scripts/openai.js');
        const proxy=row.proxy?openai.proxies.find(p=>p.name===row.proxy&&p.url===row.proxyUrl):null;
        if(row.proxy&&!proxy)throw Error('反代预设已删除或地址已变更，请在酒馆中核对后重新记住连接。');
        if(row.url){const result=await command('api-url',row.url,{api:config.type||config.source||row.api});if(result!==row.url)throw Error('网址未成功填入，已停止切换。');}
        // Native rotation without its auto-reconnect side effect; connection is
        // activated only after the URL and secret both belong to this snapshot.
        await rotate(row.secretKey,row.secretId);
        if(config.selected==='openai'){
            const s=ctx().chatCompletionSettings;s.reverse_proxy=proxy?.url||'';s.proxy_password=proxy?.password||'';
            for(const [sel,value] of [['#openai_reverse_proxy',s.reverse_proxy],['#openai_proxy_password',s.proxy_password]]){const el=document.querySelector(sel);if(el)el.value=value;}
        }
        if(await command('api',row.api)!==row.api)throw Error('接口未成功切换，请检查连接设置。');
        if(config.selected==='openai'){
            const name=proxy?.name||openai.proxies.find(p=>!p.url&&!p.password)?.name;
            if(name && await command('proxy',name)!==name)throw Error('反代配置未成功同步，请核对连接页。');
        }
        if(row.model && await command('model',row.model)!==row.model)throw Error('接口已填入，但模型不可用，请重新选择模型。');
        commit();
    }
    async function restore(id){if(busy)throw Error('正在切换，请稍候。');const row=rows().find(r=>r.id===id);if(!row)throw Error('连接记录已删除。');
        const core=await import('/script.js');if(core.isGenerating())throw Error('请等回复生成结束后再切换连接。');
        const previous=await snapshot();busy=true;core.deactivateSendButtons();
        try{await apply(row);}catch(error){try{await apply(previous)}catch{throw Error('连接未完整切换，请到 API 连接页核对后再发送。')}throw error;}finally{busy=false;core.activateSendButtons()}
    }
    async function replace(id,value){if(!value?.trim())throw Error('请输入新的密钥。');if(busy)throw Error('正在切换，请稍候。');
        const row=rows().find(r=>r.id===id);if(!row)throw Error('连接记录已删除。');
        const core=await import('/script.js');if(core.isGenerating())throw Error('请等回复生成结束后再更新密钥。');
        if(row.proxy){
            const {proxies}=await import('/scripts/openai.js');const proxy=proxies.find(p=>p.name===row.proxy&&p.url===row.proxyUrl);
            if(!proxy)throw Error('反代预设已变化，请重新保存连接。');
            proxy.password=value.trim();const c=ctx();
            if(c.mainApi==='openai'&&c.chatCompletionSettings.reverse_proxy===proxy.url){c.chatCompletionSettings.proxy_password=proxy.password;const input=document.querySelector('#openai_proxy_password');if(input)input.value=proxy.password;}
            commit();return;
        }
        if(!row.secretKey)throw Error('此接口请在酒馆连接设置中修改鉴权。');
        busy=true;const previous=activeId(row.secretKey);
        try{
            const id=await writeSecret(row.secretKey,value.trim(),'潮汐 · '+row.api);
            if(!id)throw Error('密钥保存失败，请重试。');
            row.secretId=id;const {api,url,model,secretKey,secretId,proxy,proxyUrl}=row;row.signature=JSON.stringify({api,url,model,secretKey,secretId,proxy,proxyUrl});commit();
        }finally{try{if(previous)await rotate(row.secretKey,previous)}finally{busy=false}}
    }
    function list(){return {rows:rows().map(({id,api,url,model,secretId,proxyUrl},index)=>({id,api,url:proxyUrl||url,model,hasKey:!!secretId||!!proxyUrl,number:index+1})),error:lastError};}
    const event=ctx().eventTypes.CHAT_COMPLETION_PROMPT_READY;
    if(event)ctx().eventSource.on(event,data=>{if(!data?.dryRun) return remember().catch(e=>{lastError=e.message});});
    const generation=ctx().eventTypes.GENERATION_AFTER_COMMANDS;
    if(generation)ctx().eventSource.on(generation,(_type,_options,dryRun)=>{if(!dryRun&&(!event||ctx().mainApi!=='openai'))return remember().catch(e=>{lastError=e.message});});
    return {remember,restore,replace,list,remove:id=>{const i=rows().findIndex(r=>r.id===id);if(i>=0){rows().splice(i,1);commit();}}};
}
