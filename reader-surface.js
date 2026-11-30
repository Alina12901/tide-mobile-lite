// Names and small preferences only; background images stay in Tavern's library.
export function createSurface(ctx, root) {
    const base={wall:'',opacity:-1,shadow:'theme',width:0};
    let key, prefs;
    function read(){
        const c=ctx(), id=c.groupId!=null?'group:'+c.groupId:c.characters[c.characterId]?.avatar;
        const next=id?'tide-surface:'+id:null;
        if(!prefs||next!==key){key=next;let saved;try{saved=JSON.parse(c.accountStorage.getItem(key))}catch{}prefs={...base,...saved};}
        return {...prefs};
    }
    function apply(){const p=read(),css=root.style;
        root.toggleAttribute('data-tide-wall',!!p.wall||p.opacity>=0);
        root.toggleAttribute('data-tide-custom-image',!!p.wall);
        if(p.wall)css.setProperty('--tide-chosen-wall',`url("/backgrounds/${encodeURIComponent(p.wall)}")`);else css.removeProperty('--tide-chosen-wall');
        css.setProperty('--tide-wall-opacity',String(p.opacity<0?1:p.opacity/100));
        root.toggleAttribute('data-tide-width',p.width>0);css.setProperty('--tide-chat-width',p.width+'%');
        root.toggleAttribute('data-tide-shadow',p.shadow!=='theme');
        const ink=p.shadow==='light'?'white':'black';css.setProperty('--tide-text-shadow',p.shadow==='off'?'none':`0 0 2px ${ink},0 1px 4px ${ink}`);
    }
    function save(values){read();prefs={...prefs,...values};if(key)ctx().accountStorage.setItem(key,JSON.stringify(prefs));apply();}
    async function images(){const r=await fetch('/api/backgrounds/all',{method:'POST',headers:ctx().getRequestHeaders(),body:'{}'});if(!r.ok)throw Error();const j=await r.json();return (j.images||j).map(x=>typeof x==='string'?x:x.filename).filter(Boolean);}
    return {read,save,apply,images,reset:()=>save(base)};
}
