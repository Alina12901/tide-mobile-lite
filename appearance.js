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
        source=null;
    }
    function sample(){
        const p=read(), row=document.querySelector('#chat .mes:not(.smallSysMes)'), body=row?.querySelector('.mes_text'), icon=row?.querySelector('.avatar');
        const font=p.overlay&&p.font?getComputedStyle(body||document.body).fontFamily:'';
        css('layer-font',p.overlay&&p.font?font:'');
        const color=p.overlay&&p.colors;
        css('layer-text',color?(body?getComputedStyle(body).color:'var(--SmartThemeBodyColor)'):'');
        const name = color && row?.querySelector('.name_text');
        const ink = name ? getComputedStyle(name).color : '';
        css('layer-name',ink);
        const rgb = ink.match(/[\d.]+/g)?.slice(0,3).map(v => Number(v)/255) || [1,1,1];
        const luminance = rgb.map(v => v<=0.04045 ? v/12.92 : ((v+0.055)/1.055)**2.4);
        const lightInk = luminance[0]*0.2126+luminance[1]*0.7152+luminance[2]*0.0722>0.179;
        css('layer-name-bg',lightInk ? '#17151b' : '#fffaf6');
        css('layer-quote',color?'var(--SmartThemeQuoteColor)':'');
        const style=icon&&p.overlay&&p.avatar?getComputedStyle(icon):null;
        css('avatar-shadow',style?.boxShadow);css('avatar-border',style?.border);
        for(const side of ['before','after']){
            const decoration=style&&getComputedStyle(icon,'::'+side);
            css('frame-'+side,decoration&&!['none','normal'].includes(decoration.content)?decoration.backgroundImage:'none');
        }
        // Keep locally declared font faces available independently of layout rules.
        document.getElementById('tide-overlay-faces')?.remove();
        if(p.overlay&&p.font&&source?.sheet){const faces=Array.from(source.sheet.cssRules).filter(r=>r.type===CSSRule.FONT_FACE_RULE).map(r=>r.cssText).join('\n');if(faces){const el=document.createElement('style');el.id='tide-overlay-faces';el.textContent=faces;document.head.append(el)}}
    }
    function sync(resample=false){
        const p=read(),next=document.getElementById('custom-style');
        if(!enabled)return;
        if(next!==source){release();source=next;savedMedia=source?.getAttribute('media')??null;resample=true;}
        const signature=JSON.stringify([p.overlay,p.font,p.colors,p.avatar]);
        if((p.overlay || projected.includes("true")) && (resample||signature!==projected)){
            if(source){if(savedMedia===null)source.removeAttribute('media');else source.setAttribute('media',savedMedia)}
            root.removeAttribute('data-tide-mobile');root.removeAttribute('data-tide-reading');
            try{sample()}finally{root.setAttribute('data-tide-mobile','');if(wasReading)root.setAttribute('data-tide-reading','');if(source)source.media='not all'}
            projected=signature;
        }
        if(source)source.media='not all';
        root.toggleAttribute('data-tide-layer-bg',p.overlay&&p.background);
        root.toggleAttribute('data-tide-layer-colors',p.overlay&&p.colors);
        root.toggleAttribute('data-tide-layer-avatar',p.overlay&&p.avatar);
        css('reader-face',families[p.face]||'var(--tide-layer-font,system-ui,sans-serif)');css('reader-size',p.size+'px');css('reader-line',String(p.line));
    }
    let wasReading=false;
    function refresh(force=false){wasReading=root.hasAttribute('data-tide-reading');sync(force)}
    function activate(active){
        if(active===enabled)return;
        enabled=active;
        if(active){refresh(true);observer=new MutationObserver(changes=>{if(changes.some(c=>c.target===source||c.target.parentNode===source||[...c.addedNodes,...c.removedNodes].some(n=>n.id==='custom-style')))refresh(true)});observer.observe(document.head,{childList:true,characterData:true,subtree:true})}
        else{observer?.disconnect();release();projected='';document.getElementById('tide-overlay-faces')?.remove();for(const k of ['bg','colors','avatar'])root.removeAttribute('data-tide-layer-'+k)}
    }
    function save(patch){read();for(const [k,v] of Object.entries(patch)){if(typeof defaults[k]==='boolean')prefs[k]=!!v;else if(k==='face')prefs.face=['default','system','song'].includes(v)?v:'default';else if(k==='size'||k==='line'){const n=Number(v);if(Number.isFinite(n))prefs[k]=k==='size'?Math.min(28,Math.max(12,n)):Math.min(2.4,Math.max(1.2,n));}}storage().setItem(key,JSON.stringify(prefs));refresh();return read()}
    return {activate,read,save,refresh};
}
