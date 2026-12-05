const palettes={
    paper:{name:'纸间琥珀',label:'PAPER',colors:['#a76523','#6e704e','#4d463d']},
    day:{name:'日间蜜橘',label:'DAYLIGHT',colors:['#a65d00','#ad5473','#1e3e6e']},
    night:{name:'夜间蓝粉',label:'MOONLIGHT',colors:['#a9d9ff','#d5c9fa','#ffbcd9']},
};
function toHsl(hex){const [r,g,b]=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255),max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min,l=(max+min)/2;let h=0,s=0;if(d){s=d/(1-Math.abs(2*l-1));h=((max===r?(g-b)/d:max===g?(b-r)/d+2:(r-g)/d+4)*60+360)%360}return [Math.round(h)%360,Math.round(s*100),Math.round(l*100)]}
function toHex(h,s,l){s/=100;l/=100;const a=s*Math.min(l,1-l),f=n=>{const k=(n+h/30)%12;return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0')};return '#'+f(0)+f(8)+f(4)}
export function mountDialoguePicker(box,{surface,initial,prefs,identity}){
    if(!document.getElementById('tide-dialogue-picker-css')){const link=document.createElement('link');link.id='tide-dialogue-picker-css';link.rel='stylesheet';link.href=new URL('./dialogue-picker.css',import.meta.url).href;document.head.append(link)}
    const fallback=palettes[initial].colors,owner=identity();
    const normalize=p=>({mode:['solid','gradient'].includes(p.dialogueMode)?p.dialogueMode:'theme',colors:fallback.map((v,i)=>/^#[0-9a-f]{6}$/i.test(p.dialogueColors?.[i])?p.dialogueColors[i].toLowerCase():v)});
    let saved=normalize(prefs),mode=saved.mode,colors=[...saved.colors],active=0,hsl=[0,0,0];
    box.className='tide-color-picker';
    box.innerHTML=`<div class="tc-heading"><h3>对话颜色</h3><small>COLOUR COLLECTION</small></div><p class="tc-note">先选配色，调整后点「应用配色」。</p><label class="tc-mode">颜色模式<select id="dialogueMode"><option value="theme">跟随主题</option><option value="solid">纯色</option><option value="gradient">三色渐变</option></select></label><div class="tc-sample"><small>对话预览</small><span id="dialogueSample">“把喜欢的颜色，写进下一封来信。”</span></div><div class="tc-palettes">${Object.entries(palettes).map(([key,p])=>`<button type="button" class="tc-palette" data-palette="${key}" aria-pressed="false"><b>${p.name}</b><small>${p.label}</small><span class="tc-strips">${p.colors.map(c=>`<i style="background:${c}"></i>`).join('')}</span><span class="tc-labels"><span>起始</span><span>中间</span><span>结束</span></span></button>`).join('')}</div><div class="tc-heading"><b>微调颜色</b><small>选择色位</small></div><div class="tc-editor"><div class="tc-stops">${['起始色','中间色','结束色'].map((name,i)=>`<button type="button" class="tc-stop" data-stop="${i}" aria-pressed="false"><i></i>${name}</button>`).join('')}</div><label class="tc-hex"><i></i><span>HEX<input id="dialogueHex" aria-label="十六进制颜色" spellcheck="false" maxlength="7" autocomplete="off"></span></label><p class="tc-error" role="status"></p><details><summary>色相与明暗细调</summary>${[['hue','色相',359],['sat','饱和',100],['light','明度',100]].map(([id,name,max])=>`<label class="tc-slider">${name}<input data-slider="${id}" type="range" aria-label="${name}" min="0" max="${max}"><output></output></label>`).join('')}</details></div><div class="tc-actions"><button type="button" data-reset>恢复默认</button><button type="button" data-cancel>取消</button><button type="button" data-apply>应用配色</button></div><p id="dialogueStatus" class="tc-note" role="status">按当前角色／群聊保存，独立组件保留原样。</p>`;
    const q=s=>box.querySelector(s),all=s=>[...box.querySelectorAll(s)],select=q('#dialogueMode'),hex=q('#dialogueHex'),sample=q('#dialogueSample'),error=q('.tc-error'),status=q('#dialogueStatus');
    function paint(sync=true){
        select.value=mode;const shown=mode==='theme'?fallback:colors;
        sample.style.backgroundImage=mode==='solid'?'none':`linear-gradient(90deg,${shown.join(',')})`;
        sample.style.backgroundClip=mode==='solid'?'border-box':'text';sample.style.webkitBackgroundClip=mode==='solid'?'border-box':'text';sample.style.color=mode==='solid'?shown[0]:'transparent';sample.style.webkitTextFillColor=mode==='solid'?shown[0]:'transparent';
        all('[data-palette]').forEach(b=>b.setAttribute('aria-pressed',String(mode!=='theme'&&palettes[b.dataset.palette].colors.every((c,i)=>c===colors[i]))));
        all('[data-stop]').forEach((b,i)=>{b.hidden=mode==='solid'&&i>0;b.setAttribute('aria-pressed',String(i===active));b.querySelector('i').style.background=shown[i]});
        q('.tc-hex>i').style.background=shown[active];
        if(sync){hex.value=shown[active].toUpperCase();hsl=toHsl(shown[active]);all('[data-slider]').forEach((e,i)=>e.value=hsl[i])}
        all('[data-slider]').forEach((e,i)=>e.nextElementSibling.textContent=hsl[i]+(i?'%':'°'));
        q('[data-slider=sat]').style.background=`linear-gradient(90deg,hsl(${hsl[0]} 0% 50%),hsl(${hsl[0]} 100% 50%))`;
        q('[data-slider=light]').style.background=`linear-gradient(90deg,#111,hsl(${hsl[0]} ${hsl[1]}% 50%),#fff)`;
    }
    function changed(){status.textContent='预览中，点「应用配色」保存。'}
    function customize(){if(mode==='theme'){mode='gradient';colors=[...fallback]}}
    select.onchange=()=>{if(mode==='theme'&&select.value!=='theme')colors=[...fallback];mode=select.value;if(mode==='solid')active=0;error.textContent='';changed();paint()};
    all('[data-palette]').forEach(b=>b.onclick=()=>{colors=[...palettes[b.dataset.palette].colors];if(mode==='theme')mode='gradient';error.textContent='';changed();paint()});
    all('[data-stop]').forEach(b=>b.onclick=()=>{active=Number(b.dataset.stop);error.textContent='';paint()});
    hex.oninput=()=>{const value='#'+hex.value.trim().replace(/^#/,'');if(!/^#[0-9a-f]{6}$/i.test(value)){error.textContent='请输入完整的六位色值，例如 #747C50';return}customize();colors[active]=value.toLowerCase();error.textContent='';changed();paint()};
    all('[data-slider]').forEach((e,i)=>e.oninput=()=>{customize();hsl[i]=Number(e.value);colors[active]=toHex(...hsl);hex.value=colors[active].toUpperCase();error.textContent='';changed();paint(false)});
    q('[data-reset]').onclick=()=>{mode='theme';colors=[...fallback];active=0;error.textContent='';changed();paint()};
    q('[data-cancel]').onclick=()=>{mode=saved.mode;colors=[...saved.colors];active=0;error.textContent='';paint();status.textContent='已撤销未应用的调整。'};
    q('[data-apply]').onclick=()=>{if(error.textContent){hex.focus();return}if(identity()!==owner){status.textContent='当前会话已切换，请重新打开阅读设置。';return}surface.save({dialogueMode:mode,dialogueColors:[...colors]});saved={mode,colors:[...colors]};status.textContent='已应用并保存到当前角色／群聊。'};
    paint();
}
