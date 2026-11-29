// Compile only paint/typography from a theme's CSSOM. Keep layout, interaction,
// and the theme's unrelated UI selectors outside the Tide reader.
const root = 'html[data-tide-mobile][data-tide-mobile]';
function selectors(text) {
    const parts=[];let start=0,depth=0,quote='';
    for(let i=0;i<text.length;i++){const c=text[i];if(c==='\\'){i++;continue}if(quote){if(c===quote)quote='';continue}if(c==='"'||c==="'"){quote=c;continue}if('(['.includes(c))depth++;else if(')]'.includes(c))depth--;else if(c===','&&!depth){parts.push(text.slice(start,i).trim());start=i+1}}
    return [...parts,text.slice(start).trim()];
}
export function compileTheme(sheet) {
    const groups={avatar:[],colors:[],font:[],background:[]}, vars=[],faces=[];
    const walk=(rules,conditions=[])=>{for(const rule of rules){
        const wrap=text=>conditions.reduceRight((v,q)=>`${q}{${v}}`,text);
        if(rule.type===CSSRule.FONT_FACE_RULE){faces.push(wrap(rule.cssText));continue}
        if(rule.type===CSSRule.MEDIA_RULE||rule.type===CSSRule.SUPPORTS_RULE){walk(rule.cssRules,[...conditions,`${rule.type===CSSRule.MEDIA_RULE?'@media':'@supports'} ${rule.conditionText}`]);continue}
        if(!rule.selectorText||!rule.style)continue;
        const st=rule.style;
        for(const s of selectors(rule.selectorText)){
            if(!s || s.includes('&'))continue;
            const base=/^(?:html|body|:root|\*)$/.test(s);
            const mapped=(gate,sel)=>{const prefix=`${root}[data-tide-layer-${gate}]`;return /^(?:html|:root)(?=[\s.#:\[])/.test(sel)?sel.replace(/^(?:html|:root)/,prefix):`${prefix} ${sel}`};
            const emit=(g,sel,props,extra='')=>{const lines=props.map(([key,dest])=>{const val=st.getPropertyValue(key);return val?`${dest||key}:${val} !important;`:''}).join('');if(lines)groups[g].push(wrap(`${mapped(g,sel)}{${lines}${extra}}`))};
            if(base){const custom=Array.from(st).filter(k=>k.startsWith('--'));for(const k of custom)vars.push({k,v:st.getPropertyValue(k),wrap});}
            const text=/(?:\.mes_text|\.name_text|\.ch_name)\b/.test(s);
            if(base||text){if(st.fontFamily)emit('font',base?'#chat .mes .mes_text':s,[['font-family','--tide-layer-font']]);}
            if(/\.ch_name$/.test(s))emit('colors',s+' :where(.name_text)',[['color'],['color','--tide-name-ink']]);
            if(/\.name_text$/.test(s))emit('colors',s,[['color','--tide-name-ink']]);
            if(text){emit('colors',s,[['color'],['text-shadow'],['text-decoration-color'],['-webkit-text-fill-color'],['background-image'],['background-color'],['background-clip']]);}
            if(/#bg1\b/.test(s)&&!s.includes('::'))emit('background',s,[['background-image','--tide-theme-wall']]);
            if(!/(?:\.mesAvatarWrapper|\.avatar)\b/.test(s)||/zoomed_avatar|character_select|welcomePanel|#rm_|#right-nav/.test(s))continue;
            // Preserve host ancestry (e.g. body.square-avatars) and scope generic
            // avatar selectors to a chat descendant without moving that ancestry.
            const sel=s.includes('#chat')?s:s.replace(/\.(?:mesAvatarWrapper|avatar)\b/,m=>`:is(#chat ${m})`);
            const paint=['border','border-radius','box-shadow','background','background-image','background-color','filter','opacity'];
            const props= /::?(before|after)\b/.test(s)
                ? [...paint,'content','inset','top','right','bottom','left','width','height','transform','background-size','background-position','background-repeat','z-index']
                : [...paint,'width','height','aspect-ratio','object-fit','object-position','align-self','overflow'];
            emit('avatar',sel,props.map(k=>[k]), /::?(before|after)\b/.test(s)?'position:absolute!important;pointer-events:none!important;':'');
        }
    }};
    if(sheet)walk(sheet.cssRules);
    for(const g of Object.keys(groups)){
        let body=groups[g].join('\n');if(g==='font')body=faces.join('\n')+body;
        // Only carry custom properties actually reached by this layer. Namespace
        // them so a theme cannot alter host/Tide variables when another layer is off.
        const needed=new Set();const scan=s=>{for(const m of s.matchAll(/var\(\s*(--[\w-]+)/g))needed.add(m[1])};scan(body);
        const definitions=new Map();for(const d of vars){if(!definitions.has(d.k))definitions.set(d.k,[]);definitions.get(d.k).push(d)}
        for(const k of needed)for(const d of definitions.get(k)||[])scan(d.v);
        const rewrite=s=>s.replace(/var\(\s*(--[\w-]+)/g,(m,k)=>definitions.has(k)?`var(--tide-src-${k.slice(2)}`:m);
        const declarations=vars.filter(d=>needed.has(d.k)).map(d=>d.wrap(`${root}[data-tide-layer-${g}]{--tide-src-${d.k.slice(2)}:${rewrite(d.v)};}`));
        groups[g]=declarations.join('\n')+rewrite(body);
    }
    return groups;
}
