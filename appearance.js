import {compileTheme} from './theme-layers.js';
const defaults = { overlay:false, font:false, colors:false, hostChat:false, face:'default', size:14, line:1.7 };
const families = { system:'system-ui,sans-serif', song:'TideSong,serif' };
const key='tide-appearance-v2';
export function createAppearance(storage,hostPrefs) {
    const root=document.documentElement;
    let prefs, enabled=false, source=null, savedMedia=null, observer, projected='';
    function read(){
        if(!prefs){ let stored;try{stored=JSON.parse(storage().getItem(key))}catch{} prefs=Object.fromEntries(Object.entries(defaults).map(([k,v])=>[k,stored?.[k]??v])); }
        return {...prefs};
    }
    function css(name,value){if(value)root.style.setProperty('--tide-'+name,value);else root.style.removeProperty('--tide-'+name)}
    function release(){
        if(source){if(savedMedia===null)source.removeAttribute('media');else source.setAttribute('media',savedMedia);}
        mediaQuery?.removeEventListener('change',onMedia);mediaQuery=null;source=null;
    }
    let compiled, projection, mediaQuery, modeObserver;
    // These are the host's view classes, not account preferences. Keep theme-
    // independent chrome while Tide owns the screen. Rebuild from the current
    // host preferences on exit (including theme changes made during this visit).
    const mode={bubblechat:['chat_display',1],documentstyle:['chat_display',2],waifuMode:['waifuMode',true],
        'big-avatars':['avatar_style',1],'square-avatars':['avatar_style',2],'rounded-avatars':['avatar_style',3],
        hideChatAvatars:['hideChatAvatars_enabled',true],'no-blur':['fast_ui_mode',true],
        'no-timestamps':['timestamps_enabled',false],'no-timer':['timer_enabled',false],'no-modelIcons':['timestamp_model_icon',false,true],
        'no-tokenCount':['message_token_count_enabled',false,true],'no-mesIDDisplay':['mesIDDisplay_enabled',false,true],
        expandMessageActions:['expand_message_actions',true],swipeAllMessages:['show_swipe_num_all_messages',true]};
    function chrome(active){
        for(const [name,[key,expected,native=false]] of Object.entries(mode))document.body.classList.toggle(name,active?native:hostPrefs[key]===expected);
        document.querySelector('#send_form')?.classList.toggle('compact',!active && !!hostPrefs.compact_input_area);
    }
    function onMedia(){sync(true)}
    function sync(invalidate=false){
        if(!enabled)return;
        const p=read(),next=document.getElementById('custom-style');
        if(next!==source){release();source=next;savedMedia=source?.getAttribute('media')??null;if(savedMedia){mediaQuery=window.matchMedia(savedMedia);mediaQuery.addEventListener('change',onMedia)}invalidate=true;}
        if(invalidate){compiled=null;projected=null;}
        if(source && source.media!=='not all')source.media='not all';
        const layers=['font','colors'].filter(k=>p.overlay && !p.hostChat && p[k]);
        const signature=layers.join('/');
        if(signature!==projected){
            if(layers.length && source?.sheet && (!savedMedia || window.matchMedia(savedMedia).matches)){
                compiled??=compileTheme(source.sheet);
                projection??=document.createElement('style');projection.id='tide-projected-theme';
                projection.textContent=layers.map(k=>compiled[k]).join('\n');
                if(!projection.isConnected)document.head.append(projection);
            }else{projection?.remove();projection=null;}
            projected=signature;
        }
        for(const k of ['font','colors','avatar','background'])root.toggleAttribute('data-tide-layer-'+k,layers.includes(k));
        root.toggleAttribute('data-tide-layer-bg',layers.includes('background'));
        for(const [k,setting] of Object.entries({body:'main_text_color',em:'italics_text_color',quote:'quote_text_color',underline:'underline_text_color'}))css('ink-'+k,layers.includes('colors')?hostPrefs[setting]:'');
        css('avatar-radius',p.overlay&&p.avatar?(['50%','2px','2px','8px'][hostPrefs.avatar_style]||'50%'):'');
        css('reader-face',families[p.face] || (storage().getItem('tide-mobile-skin')==='paper' && !layers.includes('font') ? 'TideSong,serif' : ''));css('reader-size',p.size+'px');css('reader-line',String(p.line));
    }
    function refresh(force=false){sync(force)}
    function activate(active){
        if(active===enabled)return;
        enabled=active;
        if(active){chrome(true);modeObserver=new MutationObserver(()=>chrome(true));
            for(const el of [document.body,document.querySelector('#send_form')])if(el)modeObserver.observe(el,{attributes:true,attributeFilter:['class']});
            refresh(true);observer=new MutationObserver(changes=>{if(changes.some(c=>c.target===source||c.target.parentNode===source||[...c.addedNodes,...c.removedNodes].some(n=>n.id==='custom-style')))refresh(true)});observer.observe(document.head,{childList:true,characterData:true,subtree:true})}
        else{modeObserver?.disconnect();chrome(false);observer?.disconnect();release();compiled=null;projected=null;projection?.remove();projection=null;for(const k of ['font','colors','avatar','background','bg'])root.removeAttribute('data-tide-layer-'+k)}
    }
    function save(patch){read();for(const [k,v] of Object.entries(patch)){if(typeof defaults[k]==='boolean')prefs[k]=!!v;else if(k==='face')prefs.face=['default','system','song'].includes(v)?v:'default';else if(k==='size'||k==='line'){const n=Number(v);if(Number.isFinite(n))prefs[k]=k==='size'?Math.min(28,Math.max(12,n)):Math.min(2.4,Math.max(1.2,n));}}storage().setItem(key,JSON.stringify(prefs));refresh();return read()}
    function resetLayers(){
        // Tear down the live projection even when the saved flags already say native.
        projection?.remove();projection=null;compiled=null;projected=null;
        storage().setItem('tide-global-hero','0');storage().setItem('tide-mobile-night','0');
        chrome(true);return save(defaults);
    }
    return {activate,read,save,refresh,resetLayers};
}
