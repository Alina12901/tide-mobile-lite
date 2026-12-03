// Corrections are restricted to undecorated Markdown prose. Component roots,
// shadow trees, iframes and plugin panels retain their own style and filters.
export function createReadability(chat, preferences, active) {
    const scopes=new Map(), changes=new Map(), pending=new Set();
    let timer, running=false, stopped=true, updates=[];
    const proseTags=new Set(['P','SPAN','Q','EM','STRONG','B','I','U','S','DEL','SMALL','BR','A','UL','OL','LI','BLOCKQUOTE','H1','H2','H3','H4','H5','H6']);
    function plain(el){return proseTags.has(el.tagName)&&!el.shadowRoot&&[...el.attributes].every(a=>['href','title','target','rel','start','type'].includes(a.name)||a.name==='style'&&(!el.style.length||changes.has(el)&&[...el.style].every(k=>changes.get(el).has(k))));}
    function eligible(el){
        const root=el.closest('.mes_text');if(!root||!chat.contains(root)||el===root)return false;
        for(let n=el;n!==root;n=n.parentElement)if(!n||!plain(n))return false;
        // Never let a text-shadow on a paragraph leak into a nested component.
        for(const child of el.querySelectorAll('*'))if(!plain(child))return false;
        return true;
    }
    const rgb=s=>{const m=s.match(/^rgba?\(([^)]+)\)$/);if(!m)return null;const v=m[1].split(/[,\s/]+/).filter(Boolean).map(Number);return [v[0],v[1],v[2],v[3]??1]};
    const lum=c=>{const v=c.slice(0,3).map(n=>{n/=255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4});return v[0]*.2126+v[1]*.7152+v[2]*.0722};
    const contrast=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
    const parent=el=>el.parentElement || el.getRootNode()?.host || el.ownerDocument.defaultView?.frameElement;
    const connected=el=>el.isConnected&&(el===chat||chat.contains(el));
    function backdrop(el) {
        let result=[0,0,0,0];
        for(let n=el;n;n=parent(n)) {
            const c=n.ownerDocument.defaultView.getComputedStyle(n);
            // A picture is not a solid background. Do not guess its luminance.
            if(c.backgroundImage!=='none' && result[3]<.98)return null;
            const b=rgb(c.backgroundColor);if(!b)continue;
            const a=result[3]+b[3]*(1-result[3]);
            if(a)result=[0,1,2].map(i=>(result[i]*result[3]+b[i]*b[3]*(1-result[3]))/a).concat(a);
            if(a>=.98)return result;
        }
        // Match the native reader's default day/night veil, not plugin panels.
        if(document.documentElement.hasAttribute('data-tide-reading'))return document.documentElement.hasAttribute('data-tide-night')?[35,29,40,1]:[250,243,235,1];
        return null;
    }
    function restore(el) {
        const record=changes.get(el);if(!record)return;
        for(const [name,{value,priority,applied}] of record)if(el.style.getPropertyValue(name)===applied){
            if(value)el.style.setProperty(name,value,priority);else el.style.removeProperty(name);
        }
        if(!record.hadStyle&&!el.style.length)el.removeAttribute('style');
        changes.delete(el);
    }
    function set(el,name,value) {
        let record=changes.get(el);if(!record){record=new Map();record.hadStyle=el.hasAttribute('style');changes.set(el,record);}
        if(!record.has(name))record.set(name,{value:el.style.getPropertyValue(name),priority:el.style.getPropertyPriority(name),applied:value});
        updates.push(()=>{el.style.setProperty(name,value,'important');record.get(name).applied=el.style.getPropertyValue(name)});
    }
    function process(el,p) {
        const allowed=eligible(el);
        restore(el);
        if(!allowed)return;
        const view=el.ownerDocument.defaultView;if(!view)return;
        const c=view.getComputedStyle(el);if(c.display==='none'||c.visibility==='hidden')return;
        for(const side of ['before','after']){const content=view.getComputedStyle(el,'::'+side).content;if(content&&!['none','normal','""',"''"].includes(content))return;}
        const hasText=[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());
        const ink=rgb(c.color), fill=rgb(c.webkitTextFillColor);
        const colored=ink && Math.max(...ink.slice(0,3))-Math.min(...ink.slice(0,3))>12;
        const noShadow=p.shadow==='off'||(p.clearColorShadow&&(colored||c.backgroundClip==='text'));
        if(noShadow && hasText)set(el,'text-shadow','none');
        else if(hasText && ['light','dark'].includes(p.shadow)){
            const ink=p.shadow==='light'?'white':'black';set(el,'text-shadow',`0 0 2px ${ink},0 1px 4px ${ink}`);
        }
        if(p.autoContrast && hasText && ink && c.backgroundClip!=='text'){
            const bg=backdrop(el),fore=fill&&fill[3]>.01?fill:ink;
            if(bg && fore[3]>.01){const paint=fore.slice(0,3).map((v,i)=>v*fore[3]+bg[i]*(1-fore[3]));
                if(contrast(paint,bg)<4.5){const target=contrast([255,255,255],bg)>=contrast([0,0,0],bg)?[255,255,255]:[0,0,0];let result=target;
                    for(let t=.1;t<=1;t+=.1){const candidate=paint.map((v,i)=>Math.round(v+(target[i]-v)*t));if(contrast(candidate,bg)>=4.5){result=candidate;break}}
                    const color=`rgb(${result.join(',')})`;set(el,'color',color);set(el,'-webkit-text-fill-color',color);
                }
            }
        }
    }
    function observe(scope,state){state.observer.observe(scope,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class','style','open']})}
    function watch(scope) {
        if(stopped||scopes.has(scope))return;
        const observer=new MutationObserver(records=>{
            for(const r of records){
                if(r.type==='attributes')enqueue(r.target);
                else if(r.type==='characterData')enqueue(r.target.parentElement);
                else {enqueue(r.target);for(const node of r.addedNodes)enqueue(node.nodeType===1?node:node.parentElement);}
            }
        });const state={observer};scopes.set(scope,state);observe(scope,state);enqueue(scope);
    }
    function enqueue(node){if(stopped||!node)return;pending.add(node);if(!timer&&!running)timer=setTimeout(work,100)}
    let iterator=null;
    function* descendants(root){if(root.nodeType===1)yield root;const w=(root.ownerDocument||document).createTreeWalker(root,1);while(w.nextNode())yield w.currentNode;}
    function work(){timer=null;if(stopped)return;running=true;for(const {observer} of scopes.values())observer.disconnect();
        const p=preferences(),start=performance.now();let count=0;updates=[];
        while(count<150&&performance.now()-start<8){
            if(!iterator){const node=pending.values().next().value;if(!node)break;pending.delete(node);iterator=descendants(node)}
            const next=iterator.next();if(next.done){iterator=null;continue}count++;
            const el=next.value;if(connected(el))process(el,p);
        }
        for(const write of updates)write();updates=[];
        for(const [scope,state] of scopes){if(!connected(scope)){state.observer.disconnect();scopes.delete(scope)}else observe(scope,state)}
        for(const el of changes.keys())if(!connected(el))changes.delete(el);
        running=false;if(iterator||pending.size)timer=setTimeout(work,16);
    }
    function stop(){stopped=true;clearTimeout(timer);timer=null;iterator=null;pending.clear();for(const {observer} of scopes.values())observer.disconnect();scopes.clear();for(const el of [...changes.keys()])restore(el)}
    function sync(){stop();const p=preferences();if(active()&&(p.autoContrast||p.clearColorShadow||p.shadow!=='theme')){stopped=false;watch(chat)}}
    return {sync,stop};
}
