// Scoped, reversible readability corrections. Work is queued in small batches;
// no polling, message rewrites, closed-shadow patches or cross-origin access.
export function createReadability(chat, preferences, active) {
    const scopes=new Map(), changes=new Map(), frames=new Map(), pending=new Set();
    let timer, running=false, stopped=true, updates=[];
    const ignored='script,style,link,meta,img,svg,canvas,video,audio,input,textarea,select,code,pre';
    const rgb=s=>{const m=s.match(/^rgba?\(([^)]+)\)$/);if(!m)return null;const v=m[1].split(/[,\s/]+/).filter(Boolean).map(Number);return [v[0],v[1],v[2],v[3]??1]};
    const lum=c=>{const v=c.slice(0,3).map(n=>{n/=255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4});return v[0]*.2126+v[1]*.7152+v[2]*.0722};
    const contrast=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
    const parent=el=>el.parentElement || el.getRootNode()?.host || el.ownerDocument.defaultView?.frameElement;
    function connected(el){if(!el.isConnected)return false;const doc=el.ownerDocument;if(doc===document)return true;try{const f=doc.defaultView?.frameElement;return !!f&&connected(f)&&f.contentDocument===doc}catch{return false}}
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
        // Transparent cards in the native Tide reader sit on its dark backdrop.
        if(document.documentElement.hasAttribute('data-tide-reading'))return [35,29,40,1];
        return null;
    }
    function restore(el) {
        const record=changes.get(el);if(!record)return;
        for(const [name,{value,priority,applied}] of record)if(el.style.getPropertyValue(name)===applied){
            if(value)el.style.setProperty(name,value,priority);else el.style.removeProperty(name);
        }
        changes.delete(el);
    }
    function set(el,name,value) {
        let record=changes.get(el);if(!record)changes.set(el,record=new Map());
        if(!record.has(name))record.set(name,{value:el.style.getPropertyValue(name),priority:el.style.getPropertyPriority(name),applied:value});
        updates.push(()=>{el.style.setProperty(name,value,'important');record.get(name).applied=el.style.getPropertyValue(name)});
    }
    const removeDrop=s=>s.replace(/drop-shadow\((?:[^()]|\([^()]*\))*\)/gi,'').trim()||'none';
    function process(el,p) {
        restore(el);
        if(el.matches(ignored)||el.closest('pre,code'))return;
        if(el.shadowRoot)watch(el.shadowRoot);
        if(el.tagName==='IFRAME'){
            if(!frames.has(el)){const load=()=>{try{const doc=el.contentDocument;if(doc?.body)watch(doc.body)}catch{}};el.addEventListener('load',load);frames.set(el,load);load();}
            return;
        }
        const view=el.ownerDocument.defaultView;if(!view)return;
        const c=view.getComputedStyle(el);if(c.display==='none'||c.visibility==='hidden')return;
        for(const side of ['before','after']){
            const ps=view.getComputedStyle(el,'::'+side),pi=rgb(ps.color);
            const text=ps.content&&!['none','normal','""',"''"].includes(ps.content)&&!ps.content.startsWith('url(');
            if(text&&(p.shadow==='off'||(p.clearColorShadow&&pi&&Math.max(...pi.slice(0,3))-Math.min(...pi.slice(0,3))>12))){
                set(el,`--tide-readable-${side}-shadow`,'none');set(el,`--tide-readable-${side}-filter`,removeDrop(ps.filter));
            }
        }
        const hasText=[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());
        const ink=rgb(c.color), fill=rgb(c.webkitTextFillColor);
        const colored=ink && Math.max(...ink.slice(0,3))-Math.min(...ink.slice(0,3))>12;
        const noShadow=p.shadow==='off'||(p.clearColorShadow&&(colored||c.backgroundClip==='text'));
        if(noShadow && hasText)set(el,'text-shadow','none');
        // Parent filters can blur every glyph even when child text-shadow is none.
        if((p.shadow==='off'||p.clearColorShadow)&&c.filter.includes('drop-shadow('))set(el,'filter',removeDrop(c.filter));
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
        const style=scope.ownerDocument.createElement('style');
        style.textContent=['before','after'].map(side=>`[style*="--tide-readable-${side}-shadow"]::${side}{text-shadow:var(--tide-readable-${side}-shadow)!important;filter:var(--tide-readable-${side}-filter)!important}`).join('');
        (scope.nodeType===11?scope:scope.ownerDocument.head).append(style);
        const observer=new MutationObserver(records=>{
            for(const r of records){
                if(r.type==='attributes')enqueue(r.target);
                else if(r.type==='characterData')enqueue(r.target.parentElement);
                else for(const node of r.addedNodes)enqueue(node.nodeType===1?node:node.parentElement);
            }
        });const state={observer,style};scopes.set(scope,state);observe(scope,state);enqueue(scope);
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
        for(const [scope,state] of scopes){if(!connected(scope)){state.observer.disconnect();state.style.remove();scopes.delete(scope)}else observe(scope,state)}
        for(const el of changes.keys())if(!connected(el))changes.delete(el);
        for(const [frame,load] of frames)if(!connected(frame)){frame.removeEventListener('load',load);frames.delete(frame)}
        running=false;if(iterator||pending.size)timer=setTimeout(work,16);
    }
    function stop(){stopped=true;clearTimeout(timer);timer=null;iterator=null;pending.clear();for(const {observer,style} of scopes.values()){observer.disconnect();style.remove()}scopes.clear();for(const [f,l] of frames)f.removeEventListener('load',l);frames.clear();for(const el of [...changes.keys()])restore(el)}
    function sync(){stop();const p=preferences();if(active()&&(p.autoContrast||p.clearColorShadow||p.shadow==='off')){stopped=false;watch(chat)}}
    return {sync,stop};
}
