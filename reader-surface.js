import {createReadability} from './readability.js';
// Names and small preferences only; background images stay in Tavern's library.
export function createSurface(ctx, root) {
    const base={wall:'',opacity:-1,transparency:-1,blur:-1,shadow:'theme',clearColorShadow:false,autoContrast:false,width:0,dialogueMode:'theme',dialogueColors:['#a76523','#6e704e','#4d463d']};
    let key, prefs, readability;
    function read(){
        const c=ctx(), id=c.groupId!=null?'group:'+c.groupId:c.characters[c.characterId]?.avatar;
        const next=id?'tide-surface:'+id:null;
        if(!prefs||next!==key){key=next;let saved;try{saved=JSON.parse(c.accountStorage.getItem(key))}catch{}prefs={...base,...saved};
            // Older transparency settings also cleared blur. Preserve their look.
            if(saved?.transparency>=0 && saved.blur==null)prefs.blur=0;
        }
        return {...prefs};
    }
    function background(p){
        root.toggleAttribute('data-tide-glass-set',p.transparency>=0);
        root.style.setProperty('--tide-glass-alpha',String(1-Math.max(0,Math.min(100,p.transparency))/100));
        const blur=Number(p.blur);
        root.toggleAttribute('data-tide-blur-set',Number.isFinite(blur)&&blur>=0);
        if(Number.isFinite(blur)&&blur>=0)root.style.setProperty('--tide-background-blur',Math.min(12,blur)+'px');
        else root.style.removeProperty('--tide-background-blur');
    }
    function apply(){
        if (!root.matches('[data-tide-reading],[data-tide-host-chat]')) {
            readability?.stop();
            return;
        }
        const p=read(),css=root.style;
        const custom=['solid','gradient'].includes(p.dialogueMode);
        root.toggleAttribute('data-tide-dialogue-custom',custom);
        root.toggleAttribute('data-tide-dialogue-solid',custom&&p.dialogueMode==='solid');
        const colors=Array.isArray(p.dialogueColors)?p.dialogueColors:base.dialogueColors;
        base.dialogueColors.forEach((fallback,i)=>css.setProperty('--tide-dialogue-'+i,/^#[0-9a-f]{6}$/i.test(colors[i])?colors[i]:fallback));
        root.toggleAttribute('data-tide-wall',!!p.wall||p.opacity>=0);
        root.toggleAttribute('data-tide-custom-image',!!p.wall);
        if(p.wall)css.setProperty('--tide-chosen-wall',`url("/backgrounds/${encodeURIComponent(p.wall)}")`);else css.removeProperty('--tide-chosen-wall');
        background(p);
        root.toggleAttribute('data-tide-width',p.width>0);css.setProperty('--tide-chat-width',p.width+'%');
        root.toggleAttribute('data-tide-shadow',p.shadow!=='theme');
        root.toggleAttribute('data-tide-shadow-off',p.shadow==='off');
        root.toggleAttribute('data-tide-color-clear',p.clearColorShadow);
        const ink=p.shadow==='light'?'white':'black';css.setProperty('--tide-text-shadow',p.shadow==='off'?'none':`0 0 2px ${ink},0 1px 4px ${ink}`);
        const chat=document.getElementById('chat');
        if(chat)readability??=createReadability(chat,read,()=>root.matches('[data-tide-reading],[data-tide-host-chat]'));
        readability?.sync();
    }
    function save(values){read();prefs={...prefs,...values};if(key)ctx().accountStorage.setItem(key,JSON.stringify(prefs));apply();}
    async function images(){const r=await fetch('/api/backgrounds/all',{method:'POST',headers:ctx().getRequestHeaders(),body:'{}'});if(!r.ok)throw Error();const j=await r.json();return (j.images||j).map(x=>typeof x==='string'?x:x.filename).filter(Boolean);}
    async function upload(file){
        const url=URL.createObjectURL(file),img=new Image();img.src=url;
        try{await img.decode();const scale=Math.min(1,2560/Math.max(img.width,img.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));const g=canvas.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,canvas.width,canvas.height);g.drawImage(img,0,0,canvas.width,canvas.height);const blob=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',.9));if(!blob)throw Error();const form=new FormData();form.append('avatar',blob,'tide-'+Date.now()+'-'+Math.random().toString(36).slice(2,8)+'.jpg');const res=await fetch('/api/backgrounds/upload',{method:'POST',headers:ctx().getRequestHeaders({omitContentType:true}),body:form});if(!res.ok)throw Error();return (await res.text()).trim();}finally{URL.revokeObjectURL(url)}
    }
    return {read,save,apply,images,upload,previewBackground:values=>background({...read(),...values}),reset:()=>save({...base})};
}
