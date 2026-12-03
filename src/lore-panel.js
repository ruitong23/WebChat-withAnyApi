const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={background:'背景',scene:'场景',character:'角色'};
const empty=()=>({enabled:false,scope:'auto',books:[],types:{background:true,scene:true,character:true},excluded:[],pinned:[],budget:12000});
export function createLorePanel({messages,conversationId,draft,onError=()=>{}}){
 let books=[],selection=empty(),loaded=false,loadError='',preview=null,tab='auto',query='',focusMessage='',revision=0,previewTimer,previewSeq=0,saveQueue=Promise.resolve(),saveState='';
 const nextDrawId=()=>Array.from(crypto.getRandomValues(new Uint32Array(4)),value=>value.toString(16).padStart(8,'0')).join('');
 let drawId=nextDrawId();
 const dialog=document.createElement('dialog');dialog.id='lore-drawer';dialog.className='lore-drawer';dialog.setAttribute('aria-labelledby','lore-title');document.body.append(dialog);
 const request=async(path,method='GET',data)=>{const response=await fetch(path,{method,headers:{'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data),signal:AbortSignal.timeout(20000)});const value=await response.json();if(!response.ok)throw new Error(value.error||'资料加载失败');return value;};
 const init=async()=>{try{const result=await request('/api/lore');books=result.books;if(!loaded)selection={...result.selection,scope:result.selection.scope||'auto'};loaded=true;loadError='';}catch(error){loadError=error.message;}if(dialog.open)render();};
 let ready=init();
 const entries=()=>books.flatMap(b=>b.entries);
 const records=()=>messages().filter(message=>message.role==='assistant'&&message.loreUsage);
 const allowed=entry=>!selection.excluded.includes(entry.id);
 const usageRows=usage=>(usage?.entries||[]).map(entry=>`<details class="lore-used-entry"><summary><span class="badge">${labels[entry.type]||'资料'}</span><strong>${esc(entry.title)}</strong><span class="small muted">约 ${entry.tokens} token${entry.partial?' · 节选':''}</span></summary><p class="hint">${esc(entry.bookName)} · ${esc(entry.reason)} · ${esc(entry.source)}</p><pre>${esc(entry.excerpt||'')}</pre></details>`).join('');
 function historyHTML(){
  const turns=records();
  const selected=turns.find(m=>m.id===focusMessage)||turns.at(-1);
  const used=selected?.loreUsage.entries||[];
  return `<p class="hint">${selected===turns.at(-1)?'最近一轮实际发送的资料。':'所选回复实际发送的资料。'}</p>${used.length?`<div class="lore-used-summary">${used.map(e=>`<span class="badge">${esc(labels[e.type])} · ${esc(e.title)}</span>`).join('')}</div>`:''}${turns.length?[...turns].reverse().map((m,i)=>`<details class="lore-turn" ${m===selected?'open':''} data-lore-message="${esc(m.id)}"><summary>第 ${turns.length-i} 次生成 · ${m.loreUsage.entries.length} 条资料<span class="small muted">约 ${m.loreUsage.tokens} token</span></summary>${usageRows(m.loreUsage)||'<p class="hint">本次未使用资料。</p>'}${m.loreUsage.skipped?.length?`<p class="hint">另有 ${m.loreUsage.skipped.length} 条资料未发送。</p>`:''}</details>`).join(''):'<div class="lore-empty">本对话还没有资料使用记录。</div>'}`;
 }
 function entryRow(entry){const pinned=selection.pinned.includes(entry.id),used=preview?.usage.entries.find(e=>e.id===entry.id),disabled=!selection.enabled||selection.scope==='manual'&&!selection.books.includes(entry.bookId)||!selection.types[entry.type];return `<div class="lore-entry ${disabled?'lore-muted':''}"><label><input type="checkbox" data-lore-entry="${entry.id}" ${allowed(entry)?'checked':''} aria-label="允许读取 ${esc(entry.title)}"><span><strong>${esc(entry.title)}</strong><small>${esc(entry.bookName)} · ${esc(used?used.partial?'将载入节选':'将载入':!allowed(entry)?'已关闭':disabled?'分类或资料库已关闭':entry.reason||'按需读取')}</small></span></label><button class="btn lore-pin ${pinned?'active':''}" data-lore-pin="${entry.id}" aria-pressed="${pinned}">${pinned?'已固定':'固定'}</button></div>`;}
 function render(){
  const scroll=dialog.querySelector('.lore-body')?.scrollTop||0,active=document.activeElement,searchFocused=active?.id==='lore-search',position=searchFocused?active.selectionStart:null;
  const focused=active&&dialog.contains(active)?[...active.attributes].find(a=>a.name.startsWith('data-lore-')):null;
  const list=(tab==='auto'?preview?.candidates||[]:entries()).filter(e=>(e.title+' '+e.aliases.join(' ')+' '+e.bookName).toLowerCase().includes(query.toLowerCase()));
  const previewStatus=!selection.enabled?'资料读取已关闭':draft()===null?'在聊天框输入下一条消息后即可预览。':preview?`将载入 ${preview.usage.entries.length} 条 · 约 ${preview.usage.tokens.toLocaleString()} token`:'正在匹配资料…';
  dialog.innerHTML=`<header class="lore-head"><div><h2 id="lore-title">资料选择</h2><p>选择会沿用到新对话</p></div><button class="icon-btn" data-lore-close aria-label="关闭资料菜单">✕</button></header><div class="lore-body"><label class="check-row lore-master"><span>允许模型读取资料</span><input type="checkbox" class="switch" data-lore-enabled ${selection.enabled?'checked':''}></label>${loadError?`<p role="alert">${esc(loadError)}</p><button class="btn" data-lore-retry>重新加载</button>`:''}<section class="lore-books"><div class="section-label"><span>资料库</span><button class="btn" data-lore-import>导入文件夹</button></div><label class="lore-scope">匹配范围<select data-lore-scope aria-label="资料匹配范围"><option value="auto" ${selection.scope==='auto'?'selected':''}>自动识别世界</option><option value="manual" ${selection.scope==='manual'?'selected':''}>手动限定资料库</option></select></label><p class="hint">${selection.scope==='auto'?'根据当前提问匹配名称、别称或背景主题。对话里提过的世界用于限定搜索范围。':'仅在下方勾选的资料库中匹配；未选择资料库时不读取。'}</p>${books.length?books.map(book=>`<label class="lore-book">${selection.scope==='manual'?`<input type="checkbox" data-lore-book="${book.id}" ${selection.books.includes(book.id)?'checked':''}>`:`<span class="badge ${preview?.usage.books?.some(b=>b.id===book.id)?'green':''}">${preview?.usage.books?.some(b=>b.id===book.id)?'已识别':'待匹配'}</span>`}<strong>${esc(book.name)}</strong><small>${book.entries.length} 条</small></label>`).join(''):'<p class="hint">还没有资料。导入包含人物、世界或场景 JSON 的文件夹。</p>'}</section><div class="lore-types">${Object.entries(labels).map(([key,label])=>`<label><input type="checkbox" data-lore-type="${key}" ${selection.types[key]?'checked':''}>${label}</label>`).join('')}</div><nav class="lore-tabs" aria-label="资料视图">${[['auto','发送前预览'],['all','全部资料'],['history','实际使用记录']].map(([id,label])=>`<button data-lore-tab="${id}" aria-pressed="${tab===id}" class="${tab===id?'active':''}">${label}</button>`).join('')}</nav>${tab==='history'?historyHTML():`<p class="hint">勾选后允许按需读取相关条目，固定的条目会随每次请求发送。提出选角或随机抽取时，才会从库中提供角色候选。</p><input id="lore-search" type="search" placeholder="搜索名称、别名、称呼…" aria-label="搜索资料" value="${esc(query)}">${tab==='auto'?`<p class="lore-preview-status" aria-live="polite">${previewStatus}</p>`:''}${Object.entries(labels).map(([type,label])=>{const group=list.filter(e=>e.type===type);return group.length?`<section class="lore-group"><h3>${label}<span>${group.length}</span></h3>${group.map(entryRow).join('')}</section>`:'';}).join('')}${!list.length?'<div class="lore-empty">没有匹配条目。提到世界、人物或地点后会自动查找，也可在“全部资料”中固定条目。</div>':''}${tab==='auto'&&preview?.usage.entries.length?`<details class="lore-excerpts"><summary>查看将发送的资料节选</summary>${usageRows(preview.usage)}</details>`:''}`}</div><footer class="lore-footer"><label>每次资料预算 <select aria-label="资料 token 预算" data-lore-budget>${[4000,8000,12000,24000].map(n=>`<option value="${n}" ${selection.budget===n?'selected':''}>${n.toLocaleString()} token</option>`).join('')}</select></label><span role="status">${esc(saveState||'仅影响后续请求')}</span></footer><input type="file" data-lore-files webkitdirectory multiple accept=".json" hidden>`;
  dialog.querySelector('.lore-body').scrollTop=scroll;if(searchFocused){const field=dialog.querySelector('#lore-search');field?.focus();field?.setSelectionRange?.(position,position);}else if(focused){dialog.querySelector(`[${focused.name}="${CSS.escape(focused.value)}"]`)?.focus({preventScroll:true});}
 }
 function save(){const current=++revision,snapshot=structuredClone(selection);saveState='正在保存…';saveQueue=saveQueue.catch(()=>{}).then(()=>request('/api/lore','PUT',{selection:snapshot})).then(()=>{if(current===revision){saveState='选择已保存';if(dialog.open)render();}}).catch(error=>{saveState='保存失败，请重试';onError(error.message);if(dialog.open)render();throw error;});saveQueue.catch(()=>{});refresh();}
 async function updatePreview(){
  const seq=++previewSeq;
  await ready;
  if(!loaded||seq!==previewSeq||!dialog.open||tab!=='auto')return;
  try{
   const content=draft();
   if(content===null)return;
   const asText=m=>({role:m.role,content:typeof m.content==='string'?m.content:(m.content||[]).filter(p=>p.type==='text').map(p=>p.text).join('\n')});
   const user=asText({role:'user',content});
   const worldMessages=[...messages().filter(m=>!m.error&&m.status!=='pending'&&m.role==='user').map(asText),user];
   const result=await request('/api/lore/preview','POST',{selection:{...structuredClone(selection),drawId,wardrobeSeed:conversationId()},messages:[user],worldMessages});
   if(seq!==previewSeq)return;
   preview=result;
   if(dialog.open&&tab!=='history')render();
  }catch(error){if(seq===previewSeq){saveState=error.message;if(dialog.open)render();}}
 }
 function refresh(){
  clearTimeout(previewTimer);
  ++previewSeq;
  preview=null;
  if(dialog.open&&tab==='auto'&&draft()!==null)previewTimer=setTimeout(updatePreview,250);
 }
 dialog.addEventListener('click',async event=>{
  const button=event.target.closest('button');if(!button)return;
  if(button.hasAttribute('data-lore-close'))return dialog.close();
  if(button.hasAttribute('data-lore-retry')){ready=init();await ready;return refresh();}
  if(button.hasAttribute('data-lore-import'))return dialog.querySelector('[data-lore-files]').click();
  if(button.dataset.loreTab){tab=button.dataset.loreTab;focusMessage='';refresh();return render();}
  if(button.dataset.lorePin){const id=button.dataset.lorePin,entry=entries().find(e=>e.id===id);selection.pinned=selection.pinned.includes(id)?selection.pinned.filter(v=>v!==id):[...selection.pinned,id];if(selection.pinned.includes(id)){selection.enabled=true;if(selection.scope==='manual')selection.books=[...new Set([...selection.books,entry.bookId])];selection.types[entry.type]=true;selection.excluded=selection.excluded.filter(v=>v!==id);}save();render();}
 });
 dialog.addEventListener('change',async event=>{
  const el=event.target;if(el.hasAttribute('data-lore-files')){try{saveState='正在导入…';const files=[...el.files].filter(f=>/\.json$/i.test(f.name));if(files.reduce((n,f)=>n+f.size,0)>24*1024**2)throw new Error('每次导入请控制在 24 MB 内');const result=await request('/api/lore/import','POST',{files:await Promise.all(files.map(async f=>({path:f.webkitRelativePath||f.name,content:await f.text()})))});await init();saveState='已导入 '+result.imported.reduce((n,b)=>n+b.entries,0)+' 条资料';render();refresh();}catch(error){saveState=error.message;render();}return;}
  if(el.hasAttribute('data-lore-enabled'))selection.enabled=el.checked;
  else if(el.hasAttribute('data-lore-scope'))selection.scope=el.value;
  else if(el.dataset.loreBook){const id=el.dataset.loreBook;selection.books=el.checked?[...new Set([...selection.books,id])]:selection.books.filter(v=>v!==id);}
  else if(el.dataset.loreType)selection.types[el.dataset.loreType]=el.checked;
  else if(el.dataset.loreEntry){const id=el.dataset.loreEntry;selection.excluded=el.checked?selection.excluded.filter(v=>v!==id):[...new Set([...selection.excluded,id])];}
  else if(el.hasAttribute('data-lore-budget'))selection.budget=Number(el.value);else return;
  save();render();
 });
 dialog.addEventListener('input',event=>{if(event.target.id==='lore-search'){query=event.target.value;render();}});
 dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left)dialog.close();}});
 return {async open(messageId=''){
  await ready;
  tab=messageId||(draft()===null&&records().length)?'history':'auto';
  focusMessage=messageId;
  preview=null;
  render();
  if(!dialog.open)dialog.showModal();
  refresh();
 },refresh,usageChanged(){if(dialog.open&&tab==='history')render();},async getSelection(){await ready;if(!loaded)throw new Error(loadError||'无法加载资料选择');const outgoing={...structuredClone(selection),drawId};drawId=nextDrawId();return outgoing;}};
}
