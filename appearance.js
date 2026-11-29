import {compileTheme} from './theme-layers.js';
const defaults = { overlay:false, background:false, font:false, colors:false, avatar:false, face:'default', size:14, line:1.7 };
const families = { system:'system-ui,sans-serif', song:'"Songti SC","STSong","Noto Serif CJK SC",SimSun,serif' };
const key='tide-appearance-v2';
export function createAppearance(storage) {
    const root=document.documentElement;
    let prefs, enabled=false, source=null, savedMedia=null, observer, projected='';
    function read(){
        if(!prefs){ let stored;try{stored=JSON.parse(storage().getItem(key))}catch{} prefs={...defaults,...stored}; }
        return {...prefs};
    }
    function css(name,value){if(value)root.style.setProperty('--tide-'+name,value);else root.style.removeProperty('--tide-'+name)}
    function release(){
        if(source){if(savedMedia===null)source.removeAttribute('media');else source.setAttribute('media',savedMedia);}
        mediaQuery?.removeEventListener('change',onMedia);mediaQuery=null;source=null;
    }
    let compiled, projection, mediaQuery;
    function onMedia(){sync(true)}
    function sync(invalidate=false){
        if(!enabled)return;
        const p=read(),next=document.getElementById('custom-style');
        if(next!==source){release();source=next;savedMedia=source?.getAttribute('media')??null;if(savedMedia){mediaQuery=window.matchMedia(savedMedia);mediaQuery.addEventListener('change',onMedia)}invalidate=true;}
        if(invalidate){compiled=null;projected=null;}
        if(source && source.media!=='not all')source.media='not all';
        const layers=['font','colors','avatar','background'].filter(k=>p.overlay && p[k]);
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
        css('reader-face',families[p.face] || '');css('reader-size',p.size+'px');css('reader-line',String(p.line));
    }
    function refresh(force=false){sync(force)}
    function activate(active){
        if(active===enabled)return;
        enabled=active;
        if(active){refresh(true);observer=new MutationObserver(changes=>{if(changes.some(c=>c.target===source||c.target.parentNode===source||[...c.addedNodes,...c.removedNodes].some(n=>n.id==='custom-style')))refresh(true)});observer.observe(document.head,{childList:true,characterData:true,subtree:true})}
        else{observer?.disconnect();release();compiled=null;projected=null;projection?.remove();projection=null;for(const k of ['font','colors','avatar','background','bg'])root.removeAttribute('data-tide-layer-'+k)}
    }
    function save(patch){read();for(const [k,v] of Object.entries(patch)){if(typeof defaults[k]==='boolean')prefs[k]=!!v;else if(k==='face')prefs.face=['default','system','song'].includes(v)?v:'default';else if(k==='size'||k==='line'){const n=Number(v);if(Number.isFinite(n))prefs[k]=k==='size'?Math.min(28,Math.max(12,n)):Math.min(2.4,Math.max(1.2,n));}}storage().setItem(key,JSON.stringify(prefs));refresh();return read()}
    function resetLayers(){
        // Tear down the live projection even when the saved flags already say native.
        projection?.remove();projection=null;compiled=null;projected=null;
        return save({overlay:false,background:false,font:false,colors:false,avatar:false});
    }
    return {activate,read,save,refresh,resetLayers};
}
