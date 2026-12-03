import {markdown} from './rendering.js';
import {createLorePanel} from './lore-panel.js';
import {t,ui,locale,localizeError} from './i18n.js';
import {addReceivedText,receptionStats} from './response-utils.js';
import {loadWorkspace,loadChat,loadSidebar,createWorkspacePersistence} from './workspace-client.js';
import {googleBase,isGoogleBase,vertexBase,isVertexBase,apiURL} from './relay.js';
const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={chat:'M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z',box:'m12 3 9 5-9 5-9-5 9-5Zm-9 5v9l9 5 9-5V8M12 13v9',server:'M4 3h16v7H4zM4 14h16v7H4zM7 6.5h.01M7 17.5h.01M11 6.5h6M11 17.5h6',link:'m10 13 4-4m-5 6-2 2a3 3 0 0 1-4-4l4-4a3 3 0 0 1 4 0m2 0 2-2a3 3 0 0 1 4 4l-4 4a3 3 0 0 1-4 0',terminal:'m5 7 4 5-4 5m8 0h6',settings:'M4 7h10m4 0h2M4 17h2m4 0h10M14 4v6M6 14v6',plus:'M12 5v14M5 12h14',search:'M21 21l-5-5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z',chevron:'m9 5 7 7-7 7',down:'m6 9 6 6 6-6',refresh:'M20 7v5h-5M4 17v-5h5m10-5a8 8 0 0 0-14-1M5 17a8 8 0 0 0 14 1',close:'m6 6 12 12M6 18 18 6',send:'M12 19V5m-6 6 6-6 6 6',stop:'M6 6h12v12H6z',panel:'M3 4h18v16H3zM15 4v16',menu:'M4 6h16M4 12h16M4 18h16',moon:'M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z',sun:'M12 3v1m0 16v1M3 12h1m16 0h1M5.6 5.6l.7.7m11.4 11.4.7.7m-12.8 0 .7-.7M17.7 6.3l.7-.7M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',shield:'M12 3 4 6v6c0 4 8 9 8 9s8-5 8-9V6l-8-3Zm-4 9 3 3 5-6',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',upload:'M12 16V4m-5 5 5-5 5 5M4 17v4h16v-4',copy:'M8 8h13v13H8zM16 8V3H3v13h5',edit:'m16 3 5 5-12 12-6 1 1-6L16 3Zm-2 2 5 5',trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',file:'M14 2H5v20h14V7l-5-5Zm0 0v6h5M8 13h8M8 17h6',paperclip:'m8 12 7-7a4 4 0 0 1 6 6L10 22a6 6 0 0 1-8-8L12 4m-5 13L17 7',bolt:'m13 2-9 12h7l-1 8 10-12h-7l1-8Z',check:'m5 12 4 4L19 6',info:'M12 11v6M12 7h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',globe:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z',cpu:'M7 7h10v10H7zM4 9H1m3 6H1M23 9h-3m3 6h-3M9 4V1m6 3V1M9 23v-3m6 3v-3M4 4h16v16H4z',code:'m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18',external:'M14 3h7v7m0-7L10 14M10 3H3v18h18v-7',folder:'M3 5h7l2 3h9v12H3z'};
const icon=(name,cls='')=>`<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.box}"/></svg>`;
const logo=()=>'<span class="logo" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
const button=(label,action,ic='',cls='')=>`<button class="btn ${cls}" data-action="${action}">${ic?icon(ic):''}${label}</button>`;
const ib=(label,action,ic,cls='')=>`<button class="icon-btn ${cls}" aria-label="${label}" title="${label}" data-action="${action}">${icon(ic)}</button>`;
const uid=()=>crypto.randomUUID?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
const requestParams=['temperature','top_p','top_k','max_tokens','repeat_penalty','presence_penalty','frequency_penalty','seed','stop','json','reasoning'];
const configurableParams=[...requestParams,'context_length','eval_batch_size','flash_attention','offload_kv_cache_to_gpu','num_experts'];
const defaults={system:'',temperature:0.7,top_p:0.95,top_k:40,max_tokens:0,repeat_penalty:1.1,presence_penalty:0,frequency_penalty:0,seed:-1,stop:'',stream:true,include_usage:true,json:false,extended:false,history:0,reasoning:'default',extra:'{}',tools:'',context_length:8192,eval_batch_size:512,flash_attention:true,offload_kv_cache_to_gpu:true,num_experts:0,...Object.fromEntries(configurableParams.map(k=>['override_'+k,false]))};
const readStorage=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
const initialWorkspace=await loadWorkspace().catch(()=>{
 $('#app').innerHTML=ui`<main class="page-content connection-form"><section class="panel"><h1 class="page-title">无法连接服务器存储</h1><p class="page-subtitle">服务器存储不可用，请启动 Node 服务并配置 Nginx 的 /api/ 转发。</p><button class="btn primary" id="retry-storage">重试</button></section></main>`;
 $('#retry-storage').onclick=()=>location.reload();return new Promise(()=>{});
});
let stored=initialWorkspace.data,temporaryKeys={},presets=stored.presets||[];
for(const profile of [stored.profile,...(stored.profiles||[])])if(profile&&/^我的\s*5090\s*(?:主机|服务端)$/.test(profile.name||''))profile.name=t('API 连接');
// Migrate only generated, empty-chat labels; existing user content stays intact.
for(const chat of stored.chats||[])if(!chat.messages?.length&&['新对话','New chat'].includes(chat.title))chat.title=t('新对话');
for(const profile of [stored.profile,...(stored.profiles||[])])if(profile){const names={'API 连接':'API 连接','API connection':'API 连接','新 API 连接':'新 API 连接','New API connection':'新 API 连接','模型服务':'模型服务','Model service':'模型服务'};if(Object.hasOwn(names,profile.name))profile.name=t(names[profile.name]);}
if(!stored.parameterPolicyVersion){for(const chat of stored.chats||[])if(chat.params){chat.legacyParameterBackup={...chat.params};chat.params.max_tokens=0;chat.params.history=0;for(const name of configurableParams)chat.params['override_'+name]=false;}}
const freshChat=()=>({id:uid(),title:t('新对话'),messages:[],params:{...defaults},created:Date.now(),model:''});
// Keep running conversations in memory independently of the currently viewed chat.
const generations=new Map(),chatDrafts=new Map();let openChatSequence=0;
let state={page:'chat',profile:stored.profile||{name:t('API 连接'),baseUrl:'',mode:'proxy',remember:true,nativeUrl:''},profiles:stored.profiles||[],models:[],connected:false,connecting:false,native:false,latency:0,model:'',chats:stored.chats?.length?stored.chats:[freshChat()],active:stored.active||'',params:{...defaults},theme:stored.theme||'light',inspector:stored.inspector!==false,inspectorTab:'inference',logs:[],attachments:[],get streaming(){return generations.has(this.active);},get controller(){return generations.get(this.active)?.controller;},draft:'',chatFilter:'',modelFilter:'',modelType:'all',result:'',jobs:[],busyModel:'',preview:false};
state.active=state.chats.some(c=>c.id===state.active)?state.active:state.chats[0].id;
state.projects=stored.projects||[];state.activeProject=stored.activeProject??'*';
state.sidebar=stored.sidebar||{expandedProjects:[],limit:15,scrollTop:0};state.listing=initialWorkspace.listing;state.sidebarLoading=false;state.chatFilter=state.sidebar.filter||'';
const sidebarLimits=new Map(Object.entries(state.listing?.limitsByGroup||{}));
const sidebarSeen=new Set(state.chatFilter?[]:state.listing?.ids);
let sidebarRequest=0;
const sidebarView=()=>({
 expandedProjects:state.sidebar.expandedProjects,
 limit:sidebarLimits.get(''),
 projectLimits:Object.fromEntries(sidebarLimits),
 focus:state.activeProject,
 filter:state.chatFilter,
 keep:state.chatFilter?undefined:[...sidebarSeen]
});
if(state.activeProject!=='*'&&state.activeProject&&!state.projects.some(p=>p.id===state.activeProject))state.activeProject='*';
state.params={...defaults,...current().params};
state.profile.id ||= uid();
let apiKey=getKey(state.profile.id);
let modalCleanup=null,discoverSeq=0,lastFocus=null,conversationScroll=null,selectedPromptPreset='',sessionSystemPrompt=state.params.system;
let shared={id:'',record:null,remote:null,dirty:{},baseline:{},effective:{},status:'idle',error:'',saving:false},sharedTimer=null;
const loadKeys=['context_length','eval_batch_size','flash_attention','offload_kv_cache_to_gpu','num_experts'];
function current(){return state.chats.find(c=>c.id===state.active)||state.chats[0];}
const lorePanel=createLorePanel({
 messages:()=>current().messages,
 conversationId:()=>current().id,
 draft:()=>composeUserContent(($('#prompt')?.value??state.draft).trim(),state.attachments),
 onError:message=>toast(message)
});
let storageStatus='saved',storageMessage='';
const workspaceSnapshot=()=>structuredClone({parameterPolicyVersion:1,profile:state.profile,profiles:state.profiles,chats:state.chats.map(chat=>{const task=generations.get(chat.id);return task&&!task.persistOutput?{...chat,messages:task.savedMessages}:chat;}),projects:state.projects,activeProject:state.activeProject,sidebar:state.sidebar,active:state.active,theme:state.theme,inspector:state.inspector,presets});
const persistence=createWorkspacePersistence({initial:initialWorkspace,read:workspaceSnapshot,sidebarView,apply:data=>{
 const previous=new Map(state.chats.map(chat=>[chat.id,chat]));
 state.chats=data.chats.map(chat=>JSON.stringify(previous.get(chat.id))===JSON.stringify(chat)?previous.get(chat.id):chat);
 state.profiles=data.profiles;state.projects=data.projects||[];presets=data.presets;
 if(state.activeProject!=='*'&&state.activeProject&&!state.projects.some(p=>p.id===state.activeProject))state.activeProject='*';
 if(!state.chats.some(chat=>chat.id===state.active))state.active=state.chats[0]?.id;
 if(!state.chats.length){const chat=freshChat();state.chats.push(chat);state.active=chat.id;}
 if(!state.streaming){state.params={...defaults,...current().params,system:sessionSystemPrompt};state.draft=$('#prompt')?.value??state.draft;render();}
 else{if($('#chat-list'))$('#chat-list').innerHTML=chatList();if($('#project-nav'))$('#project-nav').outerHTML=projectNav();}
},onSaved:(record,options)=>{
 for(const chat of state.chats){const id=options.remaps?.chats?.[chat.id];if(id){const old=chat.id,task=generations.get(old);if(task){generations.delete(old);generations.set(id,task);}if(chatDrafts.has(old)){chatDrafts.set(id,chatDrafts.get(old));chatDrafts.delete(old);}if(state.active===old)state.active=id;if(sidebarSeen.delete(old))sidebarSeen.add(id);chat.id=id;chat.title=record.data.chats.find(c=>c.id===id)?.title||chat.title+'（冲突副本）';if(state.listing)state.listing.ids=state.listing.ids.map(value=>value===old?id:value);const conversation=$('#conversation');if(conversation?.dataset.chat===old){conversation.dataset.chat=id;const title=$('#chat-title');if(title){title.dataset.dragChat=id;title.textContent=chat.title;}}}}
 if(Object.keys(options.remaps?.chats||{}).length){const list=$('#chat-list');if(list){const top=list.scrollTop;list.innerHTML=chatList();list._renderKey=sidebarRenderKey();list.scrollTop=top;}}
 for(const profile of state.profiles){const id=options.remaps?.profiles?.[profile.id];if(id){temporaryKeys[id]=temporaryKeys[profile.id];const suffix=record.data.profiles.find(p=>p.id===id)?.name.match(/（(?:冲突|恢复)副本）$/)?.[0]||'（冲突副本）';if(state.profile.id===profile.id){state.profile.id=id;state.profile.name+=suffix;}profile.id=id;profile.name+=suffix;}}
 const acknowledged=id=>options.acknowledgedProfiles?.includes(id)||options.clean&&state.page!=='connection';
 for(const profile of state.profiles){const remote=record.data.profiles?.find(p=>p.id===profile.id);if(remote){if(acknowledged(profile.id))profile._etag=remote._etag;profile.hasKey=remote.hasKey;}}
 const selected=record.data.profiles?.find(p=>p.id===state.profile.id);if(selected){state.profile.hasKey=selected.hasKey;if(acknowledged(selected.id))state.profile._etag=selected._etag;}
 if(options.clean){state.profiles=record.data.profiles||state.profiles;presets=record.data.presets||[];}
 if(options.conflicts?.length)toast(t('其他设备已有修改，已保留冲突副本'));
 for(const chat of state.chats)if(options.etags?.[chat.id])chat._etag=options.etags[chat.id];
 for(const project of state.projects)if(options.projectEtags?.[project.id])project._etag=options.projectEtags[project.id];
 if(options.clean){applySidebarRecord(record);persistence.acceptListing(record);}
},onStatus:(status,message)=>{
 const changed=message!==storageMessage;storageStatus=status;storageMessage=message;
 const label=$('#storage-status');if(label)label.outerHTML=storageStatusHTML();
 if(status==='error'&&changed)toast(localizeError(message));
}});
function save(){persistence.save();}
async function flushSave(){const target=persistence.generation;do{if(!(await persistence.flush()))return false;}while(persistence.savedGeneration<target);return true;}
function rememberDraft(){if($('#conversation')?.dataset.chat!==state.active)return;state.draft=$('#prompt')?.value??state.draft;chatDrafts.set(state.active,{text:state.draft,attachments:[...state.attachments]});}
function restoreDraft(id){const draft=chatDrafts.get(id);state.draft=draft?.text||'';state.attachments=[...(draft?.attachments||[])];}
function renameChat(id){
 const chat=state.chats.find(c=>c.id===id);if(!chat)return;
 inputModal(t('重命名对话'),t('对话名称'),chat.title,async name=>{
  const target=state.chats.find(c=>c.id===chat.id);if(!target)return toast(t('对话不存在'));
  target.title=name;save();
  const list=$('#chat-list');if(list){const top=list.scrollTop;list.innerHTML=chatList();list._renderKey=sidebarRenderKey();list.scrollTop=top;}
  if(state.active===target.id&&state.page==='chat')$('#chat-title').textContent=name;
  if(await flushSave())toast(t('对话已重命名'));
 });
 $('#modal-input').maxLength=200;
}
function storageStatusHTML(){const labels={saved:t([...generations.values()].some(task=>!task.persistOutput)?'问题已保存到服务器':'已保存到服务器'),pending:t('等待保存'),saving:t('正在保存'),error:t('保存失败 · 重试')};return `<button class="local-label storage-status ${storageStatus==='error'?'save-error':''}" id="storage-status" data-action="retry-save" title="${esc(storageMessage?localizeError(storageMessage):t([...generations.values()].some(task=>!task.persistOutput)?'回复将在生成结束后保存':'对话和连接配置保存在服务器'))}">${icon('shield')}${esc(labels[storageStatus])}</button>`;}
function projectChats(id=state.activeProject){return id==='*'?state.chats:state.chats.filter(c=>(c.projectId||'')===id);}
function sidebarCount(id){const fresh=state.chats.filter(c=>!c._etag&&(id==='*'||(c.projectId||'')===id)).length;return (id==='*'?(state.listing?.total??0):(state.listing?.counts?.[id]??0))+fresh;}
function projectNav(){
 return ui`<div class="project-nav" id="project-nav"><div class="project-heading row between"><button class="project-all" data-project="*" data-drop-project="">项目 <small>${sidebarCount('*')}</small></button>${ib(t('新建项目'),'new-project','plus')}</div></div>`;
}
function revealSelectedProject(){
 const nav=$('#chat-list'),selected=nav&&$('.project-row.selected',nav);if(!selected)return;
 const bounds=nav.getBoundingClientRect(),row=selected.getBoundingClientRect(),heading=0;
 if(row.bottom>bounds.bottom)nav.scrollTop+=row.bottom-bounds.bottom+3;
 else if(row.top<bounds.top+heading)nav.scrollTop-=bounds.top+heading-row.top;
}
async function selectProject(id){
 if(id!=='*'&&id&&!state.projects.some(p=>p.id===id))return;if(!(await flushSave()))return;
 state.activeProject=id;
 if(id==='*')state.sidebar.expandedProjects=[];
 else if(id){
  const expanded=state.sidebar.expandedProjects;
  if(expanded.includes(id))state.sidebar.expandedProjects=expanded.filter(project=>project!==id);
  else{
   state.sidebar.expandedProjects=[id,...expanded];
   sidebarLimits.set(id,Math.max(4,sidebarLimits.get(id)??0));
  }
 }
 await refreshSidebar();save();
}
function applySidebarRecord(record){
 const active=current(),retained=new Map(state.chats.filter(c=>c.id===active.id||generations.has(c.id)).map(c=>[c.id,c])),unsaved=state.chats.filter(c=>Array.isArray(c.messages)&&!c._etag&&c.id!==active.id);
 state.listing=record.listing;state.projects=record.data.projects;state.chats=record.data.chats.map(c=>{const keep=retained.get(c.id);if(keep){keep._etag=c._etag;return keep;}return c;});
 if(!state.chatFilter)for(const id of state.listing?.ids||[])sidebarSeen.add(id);
 if(!state.chats.some(c=>c.id===active.id))state.chats.push(active);
 for(const task of generations.values())if(!state.chats.some(c=>c.id===task.chat.id))state.chats.push(task.chat);
 for(const chat of unsaved)if(!state.chats.some(c=>c.id===chat.id))state.chats.push(chat);
 const ids=new Set(state.projects.map(p=>p.id));state.sidebar.expandedProjects=state.sidebar.expandedProjects.filter(id=>ids.has(id));
 if(state.activeProject!=='*'&&state.activeProject&&!ids.has(state.activeProject))state.activeProject='';
 if(state.draggingChatId)state.sidebarNeedsRender=true;
 else if($('#chat-list')&&$('#chat-list')._renderKey!==sidebarRenderKey()){const list=$('#chat-list'),top=state.sidebarReset?state.sidebar.scrollTop:list.scrollTop;state.sidebarReset=false;list.innerHTML=chatList();list._renderKey=sidebarRenderKey();state.sidebar.scrollTop=top;restoreSidebarScroll();}
 if($('#project-nav'))$('#project-nav').outerHTML=projectNav();
}
function sidebarRenderKey(){return JSON.stringify({chats:state.chats.map(c=>[c.id,c.title,c.projectId]),projects:state.projects.map(p=>[p.id,p.name,sidebarCount(p.id)]),ids:state.listing?.ids,expanded:state.sidebar.expandedProjects,focus:state.activeProject,active:state.active,remaining:state.listing?.remainingByGroup,counts:state.listing?.counts,total:state.listing?.total,filter:state.chatFilter,loading:state.sidebarLoading});}
async function refreshSidebar(){
 const request=++sidebarRequest;
 state.sidebarLoading=true;if($('#chat-list')){$('#chat-list').innerHTML=chatList();$('#chat-list')._renderKey=sidebarRenderKey();restoreSidebarScroll();}
 try{
  const record=await loadSidebar(sidebarView());if(request!==sidebarRequest)return;
  state.sidebarLoading=false;applySidebarRecord(record);persistence.acceptListing(record);
  return true;
 }catch(error){
  if(request!==sidebarRequest)return;
  state.sidebarLoading=false;toast(localizeError(error.message));if($('#chat-list'))$('#chat-list').innerHTML=chatList();
  return false;
 }
}
async function loadMoreChats(group){
 if(state.sidebarLoading||!(await flushSave())||state.sidebarLoading)return;
 const previous=sidebarLimits.get(group),step=group?4:15;
 const shown=state.listing?.shownByGroup?.[group]??0;
 sidebarLimits.set(group,Math.max(previous??0,shown)+step);
 if(await refreshSidebar()===false){
  if(previous===undefined)sidebarLimits.delete(group);
  else sidebarLimits.set(group,previous);
 }
}
function restoreSidebarScroll(){const list=$('#chat-list');if(list){state.restoringSidebar=true;list.scrollTop=state.sidebar.scrollTop||0;requestAnimationFrame(()=>{state.restoringSidebar=false;});}}
async function openChat(id){
 const sequence=++openChatSequence,requestedTask=generations.get(id);if(Object.keys(shared.dirty).length&&!(await flushShared()))return;
 if(!(await flushSave()))return;
 try{const task=requestedTask||generations.get(id),chat=task?.chat||await loadChat(id);if(sequence!==openChatSequence)return;rememberDraft();for(const previous of state.chats)if(previous.id!==chat.id&&!generations.has(previous.id)&&Array.isArray(previous.messages)){delete previous.messages;delete previous.params;}
  const index=state.chats.findIndex(c=>c.id===chat.id);if(index<0)state.chats.push(chat);else state.chats[index]=chat;if(!task)persistence.hydrate(chat);
  state.active=chat.id;state.model=chat.model||state.model;state.params={...defaults,...chat.params,system:sessionSystemPrompt};restoreDraft(chat.id);save();go('chat');await activateModelConfig();
 }catch(error){toast(localizeError(error.message));}
}
async function removeChat(id){
 if(generations.has(id))return toast(t('请先停止该对话的生成'));if(!(await flushSave()))return;
 try{if(state.active===id){const next=state.chats.find(c=>c.id!==id&&(c.projectId||'')===(current().projectId||''))||state.chats.find(c=>c.id!==id);
   const task=next&&generations.get(next.id),chat=next?(task?.chat||await loadChat(next.id)):{...freshChat(),projectId:state.activeProject==='*'?'':state.activeProject};
   if(next){state.chats[state.chats.findIndex(c=>c.id===next.id)]=chat;if(!task)persistence.hydrate(chat);}else state.chats.unshift(chat);
   state.active=chat.id;state.params={...defaults,...chat.params,system:sessionSystemPrompt};
  }
  persistence.deleteChat(id);chatDrafts.delete(id);sidebarSeen.delete(id);state.chats=state.chats.filter(c=>c.id!==id);save();render();
 }catch(error){toast(localizeError(error.message));}
}
async function moveChatTo(id,projectId){
 if(projectId&&!state.projects.some(p=>p.id===projectId))return;
 if(!(await flushSave()))return;const chat=state.chats.find(c=>c.id===id);if(!chat||(chat.projectId||'')===projectId)return;
 chat.projectId=projectId;state.activeProject=projectId;sidebarSeen.add(id);
 if(projectId)state.sidebar.expandedProjects=[projectId,...state.sidebar.expandedProjects.filter(p=>p!==projectId)];
 save();if(await flushSave())render();
}
function createProject(){
 openModal(t('新建项目'),ui`<div class="field"><label for="project-name">项目名称</label><input id="project-name" maxlength="100" placeholder="输入项目名称"></div><div class="field"><label for="project-create-scope">加入项目的对话</label><select id="project-create-scope"><option value="current">移入当前对话</option><option value="group">移入当前分组的全部对话</option><option value="empty">创建空项目</option></select></div><div class="modal-footer">${button(t('取消'),'close-modal')}${button(t('创建项目'),'confirm','folder','primary')}</div>`);
 $('[data-action="confirm"]',$('#modal-root')).onclick=()=>{
  const name=$('#project-name').value.trim();if(!name)return toast(t('请填写名称'));
  const id=uid(),project={id,name,created:Date.now(),path:'projects/'+id},scope=$('#project-create-scope').value;
  const chats=scope==='group'?projectChats():scope==='current'?[current()]:[];
  if(scope==='group')persistence.moveGroup(state.activeProject,id);
  state.projects.push(project);for(const chat of chats)chat.projectId=id;
  if(!chats.length){rememberDraft();++openChatSequence;const chat=freshChat();chat.projectId=id;state.chats.unshift(chat);state.active=chat.id;state.params={...defaults,...chat.params,system:sessionSystemPrompt};state.draft='';state.attachments=[];}
  state.activeProject=id;state.sidebar.expandedProjects=[id,...state.sidebar.expandedProjects.filter(p=>p!==id)];save();closeModal();go('chat');
 };
}
function moveChat(){
 openModal(t('移动对话到项目'),ui`<div class="field"><label for="move-project">目标项目</label><select id="move-project"><option value="">未分组</option>${state.projects.map(p=>`<option value="${esc(p.id)}" ${current().projectId===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></div><div class="modal-footer">${button(t('取消'),'close-modal')}${button(t('移动'),'confirm','folder','primary')}</div>`);
 $('[data-action="confirm"]',$('#modal-root')).onclick=()=>{const id=$('#move-project').value;closeModal();moveChatTo(state.active,id);};
}
function manageProject(id){
 const project=state.projects.find(p=>p.id===id);if(!project)return;
 openModal(t('项目设置'),ui`<div class="field"><label for="project-name">项目名称</label><input id="project-name" maxlength="100" value="${esc(project.name)}"></div><div class="field"><label>服务器数据目录中的项目路径</label><code class="project-path">${esc(project.path||'projects/'+project.id)}</code></div><div class="modal-footer project-modal-footer">${button(t('删除项目'),'delete-project','trash','ghost')}<span class="grow"></span>${button(t('取消'),'close-modal')}${button(t('保存'),'confirm','check','primary')}</div>`);
 $('[data-action="confirm"]',$('#modal-root')).onclick=()=>{const name=$('#project-name').value.trim();if(!name)return toast(t('请填写名称'));project.name=name;save();closeModal();render();};
 $('[data-action="delete-project"]',$('#modal-root')).onclick=()=>confirmModal(t('删除项目'),t('删除项目并将其中的对话移到未分组？'),()=>{state.projects=state.projects.filter(p=>p.id!==id);for(const chat of state.chats)if(chat.projectId===id)chat.projectId='';if(state.activeProject===id)state.activeProject='';save();render();});
}
function toast(text){$('#toast').textContent=text;$('#toast').classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').classList.remove('show'),3800);}
function log(path,method,status,ms,message=''){state.logs.unshift({time:new Date().toLocaleTimeString(locale,{hour12:false}),path,method,status,ms,message});state.logs=state.logs.slice(0,120);if(state.page==='logs')renderPage();}
function render(){
  const previous=conversationScroll?.snapshot(),drawers=['show-sidebar','show-inspector'].filter(name=>$('#shell')?.classList.contains(name)).join(' ');
  document.documentElement.dataset.theme=state.theme;
  $('#app').innerHTML=ui`<div class="shell ${drawers} ${!state.inspector||state.page!=='chat'?'no-inspector':''}" id="shell"><div class="mobile-overlay" data-action="close-drawers"></div>${sidebar()}<main class="workspace">${topbar()}<div id="main-page" class="${state.page==='chat'?'chat-page':'page'}"></div><footer class="statusbar"><span class="row"><span class="dot ${state.connected?'online':state.connecting?'busy':''}"></span>${state.connected?t('API 已连接'):state.connecting?t('正在连接'):t('等待连接')}</span><span>${state.connected?esc(state.profile.name):isVertexBase(state.profile.baseUrl)?'Vertex AI Express':isGoogleBase(state.profile.baseUrl)?'Google Gemini (AI Studio)':t('OpenAI 兼容接口')}</span>${state.connected?`<span class="mono">${state.latency} ms</span>`:''}<span class="right">Lumen Studio <span class="muted">/</span> 模型客户端</span></footer></main>${state.inspector&&state.page==='chat'?inspector():''}</div>`;
  renderPage(previous);bind();restoreSidebarScroll();
}
function sidebar(){return ui`<aside class="sidebar"><div class="brand row">${logo()}<div><div class="brand-name">Lumen <span>Studio</span></div><div class="brand-sub">模型客户端</div></div></div><nav class="nav" aria-label="主导航">${[['chat','chat',t('聊天'),'⌘ 1'],['models','box',t('模型库'),''],['connection','link',t('API 连接'),''],['logs','terminal',t('请求日志'),'']].map(([id,ic,name,k])=>`<button data-page="${id}" class="${state.page===id?'active':''}">${icon(ic)}<span>${name}</span>${id==='models'&&state.models.length?`<b class="badge">${state.models.length}</b>`:`<small class="shortcut">${k}</small>`}</button>`).join('')}</nav>${projectNav()}<div class="sidebar-heading row between"><span>工作空间</span><span class="small">${sidebarCount('*')} 个对话</span></div><button class="new-chat" data-action="new-chat">${icon('plus')}<span class="grow">新建对话</span><span class="shortcut">Ctrl N</span></button><div class="chat-search">${icon('search')}<input id="chat-search" placeholder="搜索对话…" value="${esc(state.chatFilter)}" aria-label="搜索对话"></div><div class="chat-list" id="chat-list">${chatList()}</div><div class="side-bottom"><button class="connection-mini" data-page="connection"><span class="dot ${state.connected?'online':''}"></span><span class="grow truncate">${esc(state.profile.name)}<small>${state.connected?ui`${state.models.length} 个模型可用`:t('添加 API 连接')}</small></span>${icon('chevron')}</button><div class="side-footer">${storageStatusHTML()}<span class="row">${ib(t('偏好设置'),'settings','settings')}${ib(t('切换深浅主题'),'theme',state.theme==='light'?'moon':'sun')}</span></div></div></aside>`;}
const generationIndicator=()=>`<span class="chat-generation-spinner" role="status" aria-label="${t('正在生成')}" title="${t('正在生成')}"></span>`;
function chatRow(c,nested=false){return ui`<div class="chat-item ${nested?'nested-chat':''} ${c.id===state.active?'selected':''}"><button data-chat="${esc(c.id)}" data-drag-chat="${esc(c.id)}" draggable="true" class="chat-open" title="${esc(c.title)}"><span class="truncate grow">${esc(c.title)}</span>${generations.has(c.id)?generationIndicator():''}</button><button class="icon-btn chat-rename" data-rename-chat="${esc(c.id)}" title="重命名对话" aria-label="${t('重命名对话')} ${esc(c.title)}">${icon('edit')}</button><button class="icon-btn chat-delete" data-delete-chat="${esc(c.id)}" title="删除对话" aria-label="删除 ${esc(c.title)}">${icon('close')}</button></div>`;}
function refreshGenerationIndicators(){for(const row of $$('#chat-list [data-chat]')){const indicator=$('.chat-generation-spinner',row);if(generations.has(row.dataset.chat)){if(!indicator)row.insertAdjacentHTML('beforeend',generationIndicator());}else indicator?.remove();}}
function chatList(){
 const expanded=state.sidebar.expandedProjects,focus=state.activeProject;
 const ids=new Set(state.listing?.ids||[]),groups=new Map(),filter=state.chatFilter.toLowerCase();
 for(const chat of state.chats){
  if((!ids.has(chat.id)&&chat._etag)||!chat.title.toLowerCase().includes(filter))continue;
  const group=chat.projectId||'';
  if(!groups.has(group))groups.set(group,[]);
  groups.get(group).push(chat);
 }
 const more=group=>state.listing?.remainingByGroup?.[group]>0?`<button class="load-more" data-action="load-more" data-sidebar-group="${esc(group)}" ${state.sidebarLoading?'disabled':''}>${t('加载更多')}${icon('down')}</button>`:'';
 const empty=group=>state.listing?.remainingByGroup?.[group]>0?'':`<p class="folder-empty">${filter?t('没有匹配的对话'):state.sidebarLoading&&sidebarCount(group)?t('加载中…'):t('暂无对话')}</p>`;
 const projects=state.projects.map(p=>{const open=expanded.includes(p.id),chats=groups.get(p.id)||[];return ui`<section class="chat-folder" data-folder="${esc(p.id)}"><div class="project-row ${focus===p.id?'selected':''}" data-drop-project="${esc(p.id)}"><button class="project-select" data-project="${esc(p.id)}" aria-expanded="${open}" title="${esc(p.name)}">${icon(open?'down':'chevron')}${icon('folder')}<span class="truncate grow">${esc(p.name)}</span><small>${sidebarCount(p.id)}</small></button>${ib(t('项目设置'),'project-settings:'+p.id,'settings')}</div>${open?`<div class="folder-chats" data-drop-project="${esc(p.id)}">${chats.length?chats.map(c=>chatRow(c,true)).join(''):empty(p.id)}${more(p.id)}</div>`:''}</section>`;}).join('');
 const root=groups.get('')||[];
 return ui`${projects}<section class="ungrouped-chats" data-drop-project=""><button class="ungrouped-heading" data-project=""><span>未分组</span><small>${sidebarCount('')}</small></button>${root.length?root.map(c=>chatRow(c)).join(''):empty('')}${more('')}</section>${state.sidebarLoading?`<p class="folder-empty" role="status">${t('加载中…')}</p>`:''}`;
}
function topbar(){const titles={chat:current().title,models:t('模型库'),connection:t('API 连接'),logs:t('请求日志'),settings:t('偏好设置')};return ui`<header class="topbar">${ib(t('展开导航'),'sidebar','menu','mobile-only')}<div class="breadcrumb"><span class="section-name">${esc(state.projects.find(p=>p.id===current().projectId)?.name||t('工作空间'))}</span><span class="slash">/</span><strong class="truncate" id="chat-title" draggable="true" data-drag-chat="${esc(current().id)}" title="${t('拖动对话到文件夹')}">${esc(titles[state.page])}</strong></div><div class="actions">${state.page==='chat'?`<button class="model-picker" data-action="pick-model">${icon('box')}<span class="truncate">${state.model?esc(modelName(state.model)):t('选择模型')}</span>${icon('down')}</button>${ib(t('移动对话到项目'),'move-chat','folder')}${ib(t('复制第一条用户消息'),'copy-first-user','copy','copy-first-action')}${ib(t('参数设置'),'inspector','panel')}`:`<span class="badge purple">${state.native?t('LM Studio 原生 + OpenAI'):state.connected?(isVertexBase(state.profile.baseUrl)?'Vertex AI Express':isGoogleBase(state.profile.baseUrl)?'Google Gemini (AI Studio)':t('OpenAI 兼容')):t('工作台')}</span>`}</div></header>`;}
function renderPage(previous=conversationScroll?.snapshot()){const el=$('#main-page');if(!el)return;el.className=state.page==='chat'?'chat-page':'page';if(state.page==='chat')el.innerHTML=chatPage();else if(state.page==='connection')el.innerHTML=connectionPage();else if(state.page==='models')el.innerHTML=modelsPage();else if(state.page==='logs')el.innerHTML=logsPage();else el.innerHTML=settingsPage();bindPage();bindConversationScroll(previous);lorePanel.refresh();}
function chatPage(){return ui`<div class="conversation" id="conversation" data-chat="${current().id}">${current().messages.length?`<div class="message-list" id="messages">${current().messages.map(messageHTML).join('')}</div>`:welcome()}</div><div class="composer-wrap"><div id="thinking-slot">${thinkingDockHTML()}</div><div class="composer">${state.attachments.length?`<div class="attachment-line" style="padding:10px 14px 0">${state.attachments.map((a,i)=>ui`<span class="attachment-chip">${a.type==='image'?`<img src="${a.data}" alt="">`:icon('file')}<span class="truncate">${esc(a.name)}</span><button class="icon-btn" data-remove-attachment="${i}" aria-label="移除附件">${icon('close')}</button></span>`).join('')}</div>`:''}<textarea id="prompt" aria-label="消息" placeholder="输入消息…" rows="2">${esc(state.draft)}</textarea><div class="composer-tools">${ib(t('添加图片或文本附件'),'attach','paperclip')}<span class="small muted">${state.model?esc(modelName(state.model)):t('尚未选择模型')}</span><span class="grow"></span>${state.preview?t('<span class="badge">演示模式</span>'):''}<span class="small muted desktop-col">Enter 发送</span><button class="send-btn" id="send" aria-label="${state.streaming?t('停止生成'):t('发送消息')}" data-action="${state.streaming?'stop':'send'}" ${!state.streaming&&(!state.connected||!state.model)?'disabled':''}>${icon(state.streaming?'stop':'send')}</button></div></div>${metricsHTML()}<div class="composer-foot"><span>${state.streaming?t('正在生成'):t('Shift + Enter 换行')}<span id="draft-size"></span></span><button class="lore-launch" data-action="lore" aria-haspopup="dialog" aria-controls="lore-drawer">${icon('file')}资料选择</button></div></div>`;}
function welcome(){return ui`<section class="welcome"><div class="welcome-logo">${logo()}</div><h1>新对话</h1><div class="welcome-actions" style="margin-top:24px">${button(state.connected?t('选择模型'):t('添加连接'),state.connected?'pick-model':'connect-page','link','primary')}${button(t('模型库'),'models-page','box')}</div></section>`;}
function contentText(m){return typeof m.content==='string'?m.content:(m.content||[]).filter(p=>p.type==='text').map(p=>p.text).join('\n');}
function messageBodyHTML(m){return `${markdown(contentText(m))}${Array.isArray(m.content)?m.content.filter(p=>p.type==='image_url').map(p=>/^data:image\//.test(p.image_url.url)?ui`<img src="${esc(p.image_url.url)}" alt="上传的图片">`:'').join(''):''}${m.tool_calls?.length?ui`<p class="muted small">工具调用</p>${m.tool_calls.map(t=>`<pre><code>${esc(t.function?.name)}\n${esc(t.function?.arguments)}</code></pre>`).join('')}${button(t('填写工具执行结果'),'tool-result','code')}`:''}`;}
function messageHTML(m,index){return `<article class="message ${m.role==='user'?'user-message':''} ${m.error?'error':''}" id="msg-${m.id}"><div class="message-head"><span class="avatar ${m.role==='assistant'?'assistant':''}">${m.role==='user'?t('你'):icon(m.role==='tool'?'code':'bolt')}</span><span>${m.role==='user'?t('你'):m.role==='tool'?t('工具结果'):esc(m.model?modelName(m.model):'Assistant')}</span>${m.status==='stopped'?t('<span class="badge">已停止</span>'):''}</div>${m.reasoning?`<details class="reasoning" data-reasoning-id="${m.id}" ${m.reasoningOpen?'open':''}><summary><span>${m.thinking?t('思考过程 · 正在接收'):t('思考过程')}</span></summary><pre></pre></details>`:''}<div class="message-content ${state.streaming&&index===current().messages.length-1?'cursor':''}">${messageBodyHTML(m)}</div>${completionNotice(m)}<div class="message-meta">${ib(t('复制消息'),'copy-message:'+m.id,'copy')}${m.role==='user'?ib(t('编辑并重新生成'),'edit-message:'+m.id,'edit'):''}${m.role==='assistant'&&!m.error?ib(t('从这里重新生成'),'regenerate:'+m.id,'refresh'):''}${m.error?button(t('重试'),'retry','refresh'):''}${m.loreUsage?`<button class="lore-message-link" data-action="view-lore:${m.id}">资料 · ${m.loreUsage.entries.length}</button>`:''}${m.ms?`<span>${(m.ms/1000).toFixed(1)} s</span>`:''}${m.role==='assistant'?ui`<span class="received-label">已接收 ${receptionLabel(m)}</span><span class="received-chars">${receptionStats(m).chars.toLocaleString()} 字符</span>`:''}</div></article>`;}
function parameterValue(name){if(!configurableParams.includes(name)||state.params['override_'+name]||Object.hasOwn(hostLoadConfig(),name))return state.params[name];return '';}
function parameterMode(name){if(!configurableParams.includes(name))return '';const enabled=state.params['override_'+name];return `<button type="button" class="param-mode ${enabled?'overridden':''}" data-override="${name}" aria-pressed="${!!enabled}">${enabled?t('恢复默认'):Object.hasOwn(hostLoadConfig(),name)?t('自定义'):t('自定义')}</button>`;}
const rangeField=(name,title,min,max,step,hint='')=>ui`<div class="field"><div class="field-head"><label for="p-${name}">${title}</label><input type="number" id="p-${name}" data-param="${name}" min="${min}" max="${max}" step="${step}" value="${parameterValue(name)}" placeholder="默认" ${!state.params['override_'+name]?'disabled':''}></div>${parameterMode(name)}<input aria-label="${title} 滑杆" type="range" data-range="${name}" min="${min}" max="${max}" step="${step}" value="${state.params[name]}" ${!state.params['override_'+name]?'disabled':''}><div class="range-labels"><span>${min}</span><span>${max}</span></div></div>`;
const checkParam=(name,label)=>`${configurableParams.includes(name)?parameterMode(name):''}<label class="check-row" for="p-${name}"><span>${label}</span><input class="switch" type="checkbox" id="p-${name}" data-param="${name}" ${state.params[name]?'checked':''} ${configurableParams.includes(name)&&!state.params['override_'+name]?'disabled':''}></label>`;
const numberField=(name,label,hint='')=>ui`<div class="field"><label for="p-${name}">${label}</label>${parameterMode(name)}<input type="number" id="p-${name}" data-param="${name}" value="${parameterValue(name)}" placeholder="默认" ${configurableParams.includes(name)&&!state.params['override_'+name]?'disabled':''} ${name==='seed'?'min="-1"':['num_experts','max_tokens','history'].includes(name)?'min="0"':'min="1"'}></div>`;
function inspector(){return ui`<aside class="inspector"><div class="inspector-head"><span class="row">${icon('settings')}模型配置</span>${ib(t('收起参数设置'),'inspector','panel')}</div><div class="inspector-tabs"><button data-tab="inference" class="${state.inspectorTab==='inference'?'active':''}">推理</button><button data-tab="load" class="${state.inspectorTab==='load'?'active':''}">加载</button><button data-tab="tools" class="${state.inspectorTab==='tools'?'active':''}">工具</button></div><div class="inspector-body">${sharedBanner()}${state.inspectorTab==='inference'?inferencePanel():state.inspectorTab==='load'?loadPanel():toolsPanel()}</div></aside>`;}
function inferencePanel(){return ui`<div class="section-label"><span>系统提示词预设</span></div><div class="field"><select id="preset-select" aria-label="系统提示词预设"><option value="" ${promptPresetValue()===''?'selected':''}>自定义提示词</option><option value="empty" ${promptPresetValue()==='empty'?'selected':''}>empty</option>${presets.map((p,i)=>`<option value="saved-${i}" ${promptPresetValue()==='saved-'+i?'selected':''}>${esc(p.name)}</option>`).join('')}</select><div class="prompt-preset-actions">${button(t('另存为新预设'),'save-preset','plus')}${button(t('更新当前预设'),'update-preset','edit').replace('<button ',`<button ${selectedSavedPreset()<0?'disabled ':''}`)}${ib(t('删除当前预设'),'delete-preset','trash').replace('<button ',`<button ${selectedSavedPreset()<0?'disabled ':''}`)}</div><p class="hint">仅保存系统提示词，不改变温度等模型参数。</p></div><div class="divider"></div><div class="section-label"><span>系统提示词</span><button class="icon-btn" data-action="system-presets" aria-label="提示词模板" title="提示词模板">${icon('file')}</button></div><div class="field"><textarea id="system-prompt" data-param="system" placeholder="系统提示词">${esc(state.params.system)}</textarea></div><div class="divider"></div><div class="section-label"><span>采样参数</span></div>${rangeField('temperature','Temperature',0,2,.05)}${rangeField('top_p','Top P',0,1,.01)}${numberField('max_tokens',t('最大输出 Tokens'))}${checkParam('stream',t('流式输出'))}${checkParam('include_usage',t('返回用量'))}${checkParam('json',t('JSON 模式'))}<details class="advanced"><summary>高级参数</summary>${rangeField('presence_penalty','Presence Penalty',-2,2,.1)}${rangeField('frequency_penalty','Frequency Penalty',-2,2,.1)}${numberField('seed',t('随机种子'))}<div class="field"><label for="stop-sequences">停止序列</label><textarea id="stop-sequences" data-param="stop" placeholder="每行一个" style="min-height:65px">${esc(state.params.stop)}</textarea></div>${numberField('history',t('历史消息数'))}${checkParam('extended',t('扩展采样'))}${rangeField('top_k','Top K',0,200,1)}${rangeField('repeat_penalty','Repeat Penalty',.8,2,.05)}<div class="field"><label>思考强度</label><select data-param="reasoning"><option value="default">默认</option>${['none','low','medium','high'].map(v=>`<option value="${v}" ${state.params.reasoning===v?'selected':''}>${v}</option>`).join('')}</select></div><div class="field"><label for="extra-json">额外参数</label><textarea id="extra-json" data-param="extra" class="mono" placeholder='{}'>${esc(state.params.extra)}</textarea></div></details>${button(t('恢复默认'),'reset-params','refresh','ghost')}`;}
function loadPanel(){return ui`<div class="section-label"><span>加载参数</span><span class="badge ${state.native?'green':''}">${state.native?t('可用'):t('不可用')}</span></div>${numberField('context_length',t('上下文长度'))}${numberField('eval_batch_size',t('批大小'))}${checkParam('flash_attention','Flash Attention')}${checkParam('offload_kv_cache_to_gpu','GPU KV Cache')}${numberField('num_experts',t('专家数'))}<div class="row">${button(t('加载'),'load-selected','cpu','primary')}</div>`;}
function toolsPanel(){return ui`<div class="section-label"><span>工具定义</span><span class="badge">JSON</span></div><div class="field"><textarea data-param="tools" class="mono" style="min-height:240px" placeholder='[]'>${esc(state.params.tools)}</textarea></div>${button(t('请求预览'),'request-preview','code')}`;}
function connectionPage(){return ui`<div class="page-content connection-form"><div class="page-heading"><h1 class="page-title">API 连接</h1></div><div class="profile-list">${state.profiles.map(p=>`<button class="profile-tab ${p.id===state.profile.id?'active':''}" data-profile="${p.id}">${icon('server')}${esc(p.name)}</button>`).join('')}${button(t('新建'),'new-profile','plus','ghost')}</div><section class="panel"><div class="field"><label for="connection-name">名称</label><input id="connection-name" value="${esc(state.profile.name)}" placeholder="连接名称"></div><div class="field"><label for="base-url">API 地址</label><input id="base-url" ${isVertexBase(state.profile.baseUrl)?'readonly':''} class="mono" type="url" value="${esc(state.profile.baseUrl)}" placeholder="https://api.example.com/v1" autocomplete="url" spellcheck="false">${isVertexBase(state.profile.baseUrl)?ui`<p class="hint">只需输入 Vertex Express API Key，无需项目 ID 或地区。</p>`:isGoogleBase(state.profile.baseUrl)?ui`<p class="hint">Google 官方地址已填好，只需输入 Gemini API Key。</p>`:''}</div><div class="field"><label for="api-key">API Key</label><div class="key-wrap"><input id="api-key" type="password" value="${esc(apiKey)}" placeholder="${state.profile.hasKey?t('已保存在服务器，留空保持不变'):'API Key'}" autocomplete="off" spellcheck="false">${ib(t('显示密钥'),'toggle-key','eye')}</div></div><div class="two-col"><div class="field"><label for="connection-mode">请求方式</label><select id="connection-mode" ${isVertexBase(state.profile.baseUrl)?'disabled':''}><option value="proxy" ${state.profile.mode==='proxy'?'selected':''}>转发</option><option value="direct" ${state.profile.mode==='direct'?'selected':''}>直连</option></select></div><div class="field"><label class="check-row" style="margin-top:29px"><span>保存密钥到服务器</span><input id="remember-key" type="checkbox" class="switch" ${state.profile.remember?'checked':''}></label></div></div><details class="advanced"><summary>高级</summary>${isVertexBase(state.profile.baseUrl)?ui`<div class="field"><label for="vertex-model">模型 ID（可选）</label><input id="vertex-model" class="mono" value="${esc(state.profile.vertexModel||'')}" placeholder="gemini-3.5-flash-lite"><p class="hint">留空使用默认模型；也可填写账号可用的 Gemini 模型 ID。</p></div>`:''}<div class="field" ${isVertexBase(state.profile.baseUrl)?'hidden':''}><label for="native-url">管理 API 地址</label><input id="native-url" class="mono" value="${esc(state.profile.nativeUrl||'')}" placeholder="可选"></div></details><div class="row action-row connection-actions">${button(state.connecting?t('连接中…'):t('连接'),'discover',state.connecting?'refresh':'bolt','primary')}${button(t('保存'),'save-connection','check')}${state.connected?button(t('断开'),'disconnect','close','ghost'):''}${state.profiles.some(p=>p.id===state.profile.id)?button(t('删除连接'),'delete-profile','trash','danger'):''}</div><div id="connection-result">${connectionResult()}</div>${isVertexBase(state.profile.baseUrl)&&state.connected?ui`<div class="field vertex-model-choice"><label for="vertex-model-choice">选择聊天模型</label><select id="vertex-model-choice"><option value="" disabled ${!state.model?'selected':''}>请选择模型</option>${state.models.map(m=>`<option value="${esc(m.id)}" ${state.model===m.id?'selected':''}>${esc(m.name)}</option>`).join('')}</select><p class="hint">仅显示通过连接检查的候选模型，非账号完整模型列表。可在高级选项添加模型 ID。</p><p class="hint">${['official','official_cache'].includes(state.vertexCatalogSource)?t('候选来源：Google 官方模型目录。点击连接可更新目录。'):t('官方目录暂时无法更新，正在使用缓存或备用名单；可在高级选项添加模型 ID。')}</p></div>`:''}</section></div>`;}
function connectionResult(){return state.result?`<div class="connection-result ${state.connected?'ok':state.connecting?'':'fail'}" role="status">${esc(state.result)}</div>`:'';}
function modelName(id){return state.models.find(m=>m.id===id)?.name||id.split('/').pop()||id;}
function bytes(n){return Number.isFinite(n)&&n>0?(n/1024**3).toFixed(1)+' GB':'—';}
function modelsPage(){const models=state.models.filter(m=>(m.name+' '+m.id).toLowerCase().includes(state.modelFilter.toLowerCase())&&(state.modelType==='all'||state.modelType==='loaded'&&m.loaded||m.type===state.modelType));return ui`<div class="page-content"><div class="page-heading row between"><div><h1 class="page-title">模型库</h1><p class="page-subtitle">${state.connected?ui`${state.profile.name} · ${state.models.length} 个可用模型`:t('未连接')}</p></div><div class="row">${button(t('刷新'),'refresh-models','refresh')}${button(t('下载模型'),'download-model','download','primary')}</div></div><div class="models-toolbar"><div class="search-box grow">${icon('search')}<input id="model-search" aria-label="搜索模型" placeholder="搜索模型…" value="${esc(state.modelFilter)}"></div><div class="segmented">${[['all',t('全部')],['loaded',t('已加载')],['embedding',t('嵌入模型')]].map(([v,t])=>`<button data-model-type="${v}" class="${state.modelType===v?'active':''}">${t}</button>`).join('')}</div></div>${models.length?ui`<div class="table-wrap"><table class="model-table"><thead><tr><th>模型</th><th class="tablet-col">参数量</th><th class="desktop-col">量化 / 大小</th><th>状态</th><th style="text-align:right">操作</th></tr></thead><tbody>${models.map(m=>ui`<tr><td class="model-id-column"><div class="row">${icon(m.type==='embedding'?'code':'box')}<div><div class="name">${esc(m.name)}</div><div class="id">${esc(m.id)}</div></div></div></td><td class="tablet-col">${esc(m.params||'—')}</td><td class="desktop-col"><span class="badge">${esc(m.quant||'—')}</span><span class="small muted" style="margin-left:5px">${bytes(m.size)}</span></td><td><span class="badge ${m.loaded?'green':''}">${m.loaded?t('已加载'):m.native?t('未加载'):t('可调用')}</span></td><td><div class="row" style="justify-content:flex-end">${state.native?`<button class="icon-btn" data-manage="${esc(m.id)}" aria-label="${m.loaded?t('卸载'):t('加载')} ${esc(m.name)}" title="${m.loaded?t('卸载模型'):t('加载模型')}" ${state.busyModel?'disabled':''}>${icon(state.busyModel===m.id?'refresh':m.loaded?'stop':'cpu',state.busyModel===m.id?'spin':'')}</button>`:''}<button class="btn" data-use-model="${esc(m.id)}" ${m.type==='embedding'?t('disabled title="嵌入模型不能用于聊天"'):''}>聊天${icon('chevron')}</button></div></td></tr>`).join('')}</tbody></table></div>`:`<div class="table-wrap empty-table">${icon('box')}<p>${state.connected?t('没有匹配的模型'):t('未连接')}</p><span class="small">${state.connected?'':''}</span><div>${button(state.connected?t('刷新模型'):t('添加 API 连接'),state.connected?'refresh-models':'connect-page','link','primary')}</div></div>`}${state.jobs.map(j=>`<div class="download-job">${icon('download')}<span class="grow truncate">${esc(j.model)}</span><span>${esc(j.status)}</span>${j.percent!=null?`<progress max="100" value="${j.percent}"></progress>`:''}${j.job_id?ui`<button class="icon-btn" data-job="${esc(j.job_id)}" aria-label="刷新下载进度">${icon('refresh')}</button>`:''}</div>`).join('')}</div>`;}
function logsPage(){return ui`<div class="page-content"><div class="page-heading row between"><div><h1 class="page-title">请求日志</h1><p class="page-subtitle">检查接口路径、状态与耗时。此处不记录密钥、提示词或回答内容。</p></div>${button(t('清空'),'clear-logs','trash')}</div><div class="panel">${state.logs.length?state.logs.map(l=>`<div class="log-row ${l.status>=400?'error':''}"><time>${l.time}</time><span class="method">${l.method}</span><span class="grow">${esc(l.path)}${l.message?`<br><span class="small">${esc(l.message)}</span>`:''}</span><span>${l.status||'ERR'}</span><span class="muted">${l.ms}ms</span></div>`).join(''):'<div class="empty-table">'+icon('terminal')+t('<p>暂无记录</p><span class="small"></span></div>')}</div></div>`;}
function settingsPage(){return ui`<div class="page-content connection-form"><div class="page-heading"><h1 class="page-title">设置</h1></div><section class="panel"><h2>外观</h2><div class="row between"><span>主题</span><div class="segmented"><button data-action="light-theme" class="${state.theme==='light'?'active':''}">浅色</button><button data-action="dark-theme" class="${state.theme==='dark'?'active':''}">深色</button></div></div></section><section class="panel"><h2>数据</h2><div class="row" style="flex-wrap:wrap">${button(t('导出对话'),'export-all','download')}${button(t('导入对话'),'import','upload')}${button(t('导入此浏览器的旧数据'),'import-browser','upload')}${button(t('清除密钥'),'forget-keys','shield','ghost')}</div></section><section class="panel"><h2>工具</h2><div class="row" style="flex-wrap:wrap">${button(t('快捷键'),'shortcuts','code')}${button(t('嵌入测试'),'embeddings','code')}${button(t('演示'),'demo','bolt')}</div></section></div>`;}
function bind(){
  $('#app').onclick=onClick;
  $('#chat-search').oninput=e=>{state.chatFilter=e.target.value;state.sidebar.filter=state.chatFilter;state.sidebar.scrollTop=0;state.sidebarReset=true;save();clearTimeout(bind.searchTimer);bind.searchTimer=setTimeout(async()=>{if(await flushSave())await refreshSidebar();},220);};
  const list=$('#chat-list');list._renderKey=sidebarRenderKey();list.onscroll=()=>{if(state.restoringSidebar)return;state.sidebar.scrollTop=list.scrollTop;clearTimeout(bind.scrollTimer);if(!state.draggingChatId)bind.scrollTimer=setTimeout(save,500);};
  const app=$('#app');
  app.ondragstart=e=>{const el=e.target.closest('[data-drag-chat]');if(!el)return;state.draggingChatId=el.dataset.dragChat;clearTimeout(bind.scrollTimer);e.dataTransfer.setData('application/x-lumen-chat-id',el.dataset.dragChat);e.dataTransfer.setData('text/plain',el.dataset.dragChat);e.dataTransfer.effectAllowed='move';el.classList.add('dragging-chat');};
  app.ondragend=()=>{state.draggingChatId='';$$('.dragging-chat,.drop-target').forEach(el=>el.classList.remove('dragging-chat','drop-target'));if(state.sidebarNeedsRender){state.sidebarNeedsRender=false;$('#chat-list').innerHTML=chatList();restoreSidebarScroll();}if(!persistence.dirty)save();};
  app.ondragover=e=>{const target=e.target.closest('[data-drop-project]');if(!target||!Array.from(e.dataTransfer.types).includes('application/x-lumen-chat-id'))return;e.preventDefault();e.dataTransfer.dropEffect='move';$$('.drop-target').forEach(el=>el.classList.remove('drop-target'));target.classList.add('drop-target');};
  app.ondragleave=e=>{const target=e.target.closest('[data-drop-project]');if(target&&!target.contains(e.relatedTarget))target.classList.remove('drop-target');};
  app.ondrop=e=>{const target=e.target.closest('[data-drop-project]');if(!target)return;const id=e.dataTransfer.getData('application/x-lumen-chat-id');if(!id)return;e.preventDefault();target.classList.remove('drop-target');moveChatTo(id,target.dataset.dropProject);};
  $$('[data-param]').forEach(el=>{el.onchange=()=>updateParam(el);if(el.dataset.param==='system')el.oninput=()=>updateParam(el);});
  $$('[data-range]').forEach(el=>el.oninput=()=>{state.params[el.dataset.range]=Number(el.value);state.params['override_'+el.dataset.range]=true;const n=$('#p-'+el.dataset.range);if(n)n.value=el.value;persistParams();});
  const preset=$('#preset-select');if(preset)preset.onchange=()=>applyPreset(preset.value);
}
function bindPage(){
 const prompt=$('#prompt');if(prompt){prompt.oninput=()=>{lorePanel.refresh();state.draft=prompt.value;prompt.style.height='auto';prompt.style.height=Math.min(prompt.scrollHeight,200)+'px';$('#draft-size').textContent=prompt.value.length?' · '+prompt.value.length+t(' 字符'):'';};prompt.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!state.streaming)send();}};}
 const messageMap=new Map(current().messages.map(m=>['msg-'+m.id,m]));for(const el of $$('.message'))if(messageMap.has(el.id))renderedMessages.set(el,messageMap.get(el.id));for(const detail of $$('.reasoning')){const m=messageMap.get('msg-'+detail.dataset.reasoningId);if(detail.open)populateReasoning(detail,m);}renderThinkingDock();
 const vertexChoice=$('#vertex-model-choice');if(vertexChoice)vertexChoice.onchange=()=>setModel(vertexChoice.value);
 const search=$('#model-search');if(search)search.oninput=()=>{const pos=search.selectionStart;state.modelFilter=search.value;renderPage();const n=$('#model-search');n.focus();n.setSelectionRange(pos,pos);};
 // Discovery is started after the user submits both address and key, so input focus is never interrupted.
}
function updateParam(el){const name=el.dataset.param;let value=el.type==='checkbox'?el.checked:el.type==='number'?Number(el.value):el.value;if(el.type==='number'&&(!Number.isFinite(value)||el.validity.rangeUnderflow||el.validity.rangeOverflow)){toast(t('参数超出允许范围'));el.value=state.params[name];return;}state.params[name]=value;if(name==='system')syncPromptPresetSelection();if(configurableParams.includes(name))state.params['override_'+name]=true;const range=$(`[data-range="${name}"]`);if(range)range.value=value;persistParams();}
function persistParams(){sessionSystemPrompt=state.params.system;current().params={...state.params};save();scheduleSharedSave();}
function go(page){rememberDraft();$('#shell')?.classList.remove('show-sidebar','show-inspector');state.page=page;render();}
async function setModel(id){if(Object.keys(shared.dirty).length&&!(await flushShared()))return toast(t('当前模型还有未同步的修改，请先处理配置面板中的提示'));state.model=id;current().model=id;save();render();await activateModelConfig();}
async function onClick(e){const el=e.target.closest('button,[data-action]');if(!el||el.disabled)return;if(state.preparing)return toast(t('正在读取最新共享参数，请稍候'));
 if(el.dataset.override){const name=el.dataset.override;state.params['override_'+name]=!state.params['override_'+name];if(name==='max_tokens'&&!state.params.override_max_tokens)state.params.max_tokens=0;persistParams();renderInspector();return;}
 if(el.dataset.page)return go(el.dataset.page);
 if(el.hasAttribute('data-project'))return selectProject(el.dataset.project);
 if(el.dataset.chat)return openChat(el.dataset.chat);
 if(el.dataset.renameChat)return renameChat(el.dataset.renameChat);
 if(el.dataset.deleteChat)return confirmModal(t('删除对话'),t('删除此对话？'),()=>removeChat(el.dataset.deleteChat));
 if(el.dataset.tab){state.inspectorTab=el.dataset.tab;renderInspector();return;}
 if(el.dataset.useModel){await setModel(el.dataset.useModel);go('chat');$('#prompt')?.focus();return;}
 if(el.dataset.manage)return manageModel(el.dataset.manage);
 if(el.dataset.modelType){state.modelType=el.dataset.modelType;return renderPage();}
 if(el.dataset.removeAttachment){state.draft=$('#prompt')?.value||'';state.attachments.splice(Number(el.dataset.removeAttachment),1);return renderPage();}
 if(el.dataset.profile){if(Object.keys(shared.dirty).length&&!(await flushShared()))return;const p=state.profiles.find(p=>p.id===el.dataset.profile);state.profile={...p};apiKey=getKey(p.id);disconnect(false);state.result='';save();render();if(p.baseUrl)discover();return;}
 if(el.dataset.job)return refreshJob(el.dataset.job);
 const action=el.dataset.action||'';if(action.startsWith('project-settings:'))return manageProject(action.slice('project-settings:'.length));if(action.startsWith('copy-message:'))return copy(contentText(current().messages.find(m=>m.id===action.split(':')[1])));
 if(action==='lore')return lorePanel.open();
 if(action.startsWith('view-lore:'))return lorePanel.open(action.slice('view-lore:'.length));
 if(action.startsWith('edit-message:'))return editMessage(action.split(':')[1]);
 if(action.startsWith('regenerate:'))return regenerate(action.split(':')[1]);
 switch(action){case 'load-more':return loadMoreChats(el.dataset.sidebarGroup);case 'new-project':createProject();break;case 'move-chat':moveChat();break;case 'new-chat':{rememberDraft();++openChatSequence;const c=freshChat();c.projectId=state.activeProject==='*'?'':state.activeProject;if(c.projectId)state.sidebar.expandedProjects=[c.projectId,...state.sidebar.expandedProjects.filter(id=>id!==c.projectId)];c.params={...state.params,system:sessionSystemPrompt};c.model=state.model;state.chats.unshift(c);state.active=c.id;state.draft='';state.attachments=[];save();go('chat');$('#prompt')?.focus();}break;
 case 'send':send();break;case 'stop':{const task=generations.get(state.active);if(task?.remote)stopServerGeneration(task);else state.controller?.abort();}break;case 'pick-model':pickModel();break;case 'connect-page':go('connection');break;case 'models-page':go('models');break;case 'discover':discover();break;case 'refresh-models':discover();break;case 'save-connection':readConnectionForm();storeConnection();if(await flushSave())toast(t('连接已保存'));break;case 'retry-save':await flushSave();break;case 'import-browser':await importBrowserData();break;case 'disconnect':disconnect();break;
 case 'inspector':if(innerWidth<=1120){if(!$('.inspector')){state.inspector=true;render();}$('#shell').classList.toggle('show-inspector');}else{state.inspector=!state.inspector;save();render();}break;
 case 'sidebar':$('#shell').classList.toggle('show-sidebar');restoreSidebarScroll();break;case 'close-drawers':$('#shell').classList.remove('show-sidebar','show-inspector');break;
 case 'theme':state.theme=state.theme==='light'?'dark':'light';save();render();break;case 'light-theme':case 'dark-theme':state.theme=action.split('-')[0];save();render();break;case 'settings':go('settings');break;
 case 'toggle-key':{const key=$('#api-key');key.type=key.type==='password'?'text':'password';}break;
 case 'reset-params':state.params={...defaults,system:state.params.system};persistParams();renderInspector();toast(t('生成参数已恢复默认'));break;
 case 'save-preset':{const system=state.params.system;inputModal(t('另存为新提示词预设'),t('预设名称'),t('我的提示词'),name=>{presets.push({name,params:{system}});selectedPromptPreset='saved-'+(presets.length-1);save();renderInspector();toast(t('提示词预设已保存'));});}break;
 case 'update-preset':{const index=selectedSavedPreset();if(index<0)break;const system=state.params.system;inputModal(t('更新系统提示词预设'),t('预设名称'),presets[index].name,name=>{presets[index]={...presets[index],name,params:{system}};selectedPromptPreset='saved-'+index;save();renderInspector();toast(t('提示词预设已更新'));});}break;
 case 'delete-preset':{const index=selectedSavedPreset();if(index<0)break;confirmModal(t('删除系统提示词预设'),t('删除此预设？当前对话的提示词会保留。'),()=>{presets.splice(index,1);selectedPromptPreset='';save();renderInspector();toast(t('提示词预设已删除'));});}break;
 case 'system-presets':systemPresets();break;case 'copy-first-user':{const message=current().messages.find(m=>m.role==='user');if(message)copy(contentText(message));else toast(t('当前对话没有用户消息'));break;}case 'export-chat':exportData(false);break;case 'export-all':exportData(true);break;case 'import':$('#import-input').click();break;case 'attach':$('#file-input').click();break;
 case 'clear-logs':state.logs=[];renderPage();break;case 'new-profile':newProfile();break;case 'delete-profile':deleteProfile();break;
 case 'load-selected':if(!state.model)return toast(t('请先选择模型'));manageModel(state.model,true);break;case 'download-model':downloadModal();break;case 'retry':retry();break;case 'tool-result':toolResult();break;case 'request-preview':requestPreview();break;case 'shortcuts':openModal(t('快捷键'),t('<div class="capability-list"><div class="capability">新建对话 <span class="grow"></span><kbd>Ctrl + N</kbd></div><div class="capability">发送消息 <span class="grow"></span><kbd>Enter</kbd></div><div class="capability">换行 <span class="grow"></span><kbd>Shift + Enter</kbd></div><div class="capability">关闭弹窗 <span class="grow"></span><kbd>Escape</kbd></div></div>'));break;
 case 'forget-keys':confirmModal(t('清除密钥'),t('移除此工作台在服务器中保存的所有 API 密钥。'),async()=>{persistence.clearKeys();temporaryKeys={};apiKey='';save();if(await flushSave())toast(t('已清除保存的密钥'));});break;
 case 'demo':startDemo();break;case 'embeddings':embeddingsModal();break;case 'show-thinking':showThinking();break;case 'continue-output':continueOutput();break;
 case 'refresh-config':await refreshHostConfig();break;
 case 'publish-config':await publishCurrentConfig();break;
 case 'accept-shared':shared.dirty={};shared.baseline={};if(shared.remote)shared.record=shared.remote;shared.remote=null;shared.status='synced';await activateModelConfig(true);break;
 case 'overwrite-shared':if(shared.remote){shared.record=shared.remote;shared.remote=null;}await flushShared(true);break;
 case 'import-config':importModelConfig();break;
 }
}
function renderInspector(){const el=$('.inspector');if(!el)return;const scroll=$('.inspector-body',el)?.scrollTop||0;const body=document.createElement('div');body.innerHTML=inspector();el.replaceWith(body.firstElementChild);bind();if($('.inspector-body'))$('.inspector-body').scrollTop=scroll;}
function presetSystem(preset){return typeof preset?.params?.system==='string'?preset.params.system:'';}
function promptPresetValue(){if(selectedPromptPreset.startsWith('saved-')&&presets[Number(selectedPromptPreset.slice(6))])return selectedPromptPreset;if(!state.params.system)return 'empty';const index=presets.findIndex(p=>presetSystem(p)===state.params.system);return index>=0?'saved-'+index:'';}
function selectedSavedPreset(){const value=promptPresetValue();return value.startsWith('saved-')?Number(value.slice(6)):-1;}
function syncPromptPresetSelection(){const select=$('#preset-select');if(select)select.value=promptPresetValue();for(const action of ['update-preset','delete-preset']){const control=$(`[data-action="${action}"]`);if(control)control.disabled=selectedSavedPreset()<0;}}
function applyPreset(value){if(value==='empty')state.params.system='';else if(value.startsWith('saved-')&&presets[Number(value.slice(6))])state.params.system=presetSystem(presets[Number(value.slice(6))]);else return;selectedPromptPreset=value;persistParams();renderInspector();toast(t('系统提示词已应用'));}

function readConnectionForm(){if(!$('#base-url'))return;const old=state.profile.baseUrl;state.profile={...state.profile,name:$('#connection-name').value.trim()||t('模型服务'),baseUrl:$('#base-url').value.trim(),mode:$('#connection-mode').value,remember:$('#remember-key').checked,nativeUrl:$('#native-url').value.trim(),...(isVertexBase($('#base-url').value)?{mode:'proxy',vertexModel:$('#vertex-model')?.value.trim()||''}:{})};apiKey=$('#api-key').value.trim();if(old!==state.profile.baseUrl){state.connected=false;state.models=[];state.native=false;state.model='';}}
function storeConnection(){state.profile.id ||= uid();temporaryKeys[state.profile.id]=apiKey;if(state.profile.remember&&apiKey)persistence.setKey(state.profile.id,apiKey);else if(!state.profile.remember)persistence.setKey(state.profile.id,'');if(state.profile.baseUrl){const i=state.profiles.findIndex(p=>p.id===state.profile.id);const p={...state.profile};if(i>=0)state.profiles[i]=p;else state.profiles.push(p);}save();}
function getKey(id){return temporaryKeys[id]??'';}
async function newProfile(){
 if(Object.keys(shared.dirty).length&&!(await flushShared()))return;
 openModal(t('新 API 连接'),ui`<p class="page-subtitle">选择接口类型</p><div class="provider-options"><button class="prompt-preset" data-provider="vertex"><strong>Vertex AI Express</strong><p>只需输入 Vertex Express API Key，无需项目 ID 或地区。</p></button><button class="prompt-preset" data-provider="openai"><strong>OpenAI / 兼容接口</strong><p>连接 OpenAI、LM Studio 或其他兼容服务。</p></button><button class="prompt-preset" data-provider="google"><strong>Google Gemini (AI Studio)</strong><p>已填好 Google 官方地址，只需输入 Gemini API Key。</p></button></div>`);
 $$('[data-provider]',$('#modal-root')).forEach(el=>el.onclick=()=>{
  const provider=el.dataset.provider,google=provider==='google',vertex=provider==='vertex';closeModal();disconnect(false);
  state.profile={id:uid(),name:vertex?'Vertex AI Express':google?'Google Gemini':'OpenAI',provider,baseUrl:vertex?vertexBase:google?googleBase:'https://api.openai.com/v1',mode:'proxy',remember:true,nativeUrl:''};
  apiKey='';render();$('#api-key')?.focus();
 });
}
function deleteProfile(){
 const id=state.profile.id,target=state.profiles.find(p=>p.id===id);if(!target)return;
 confirmModal(t('删除 API 连接'),ui`删除“${target.name}”及其保存的 API Key？已有对话会保留。`,async()=>{
  if(Object.keys(shared.dirty).length&&!(await flushShared()))return;
  if(!(await flushSave()))return;
  if(!state.profiles.some(p=>p.id===id))return;
  disconnect(false);state.profiles=state.profiles.filter(p=>p.id!==id);delete temporaryKeys[id];
  state.profile={...(state.profiles[0]||{id:uid(),name:t('API 连接'),baseUrl:'',mode:'proxy',remember:true,nativeUrl:''})};apiKey=getKey(state.profile.id);
  save();render();if(!(await flushSave()))return;
  if(state.profiles.some(p=>p.id===id)){toast(t('连接已被其他设备修改，未删除，请重新确认'));return render();}
  toast(t('API 连接已删除'));if(state.profile.baseUrl)discover(true);
 });
}
async function importBrowserData(){
 const legacy=readStorage('lumen.v1',{}),oldPresets=readStorage('lumen.presets',[]),uiPrefs=readStorage('lumen.ui',{});if(!legacy?.chats?.length&&!oldPresets.length&&!Object.keys(uiPrefs).length)return toast(t('此浏览器没有可导入的旧数据'));
 const ids=new Set(state.chats.map(chat=>chat.id)),chats=(legacy.chats||[]).filter(chat=>!ids.has(chat.id)).map(chat=>({...chat,projectId:state.projects.some(p=>p.id===chat.projectId)?chat.projectId:''}));
 state.chats.unshift(...chats);if(chats.length){state.active=chats[0].id;state.activeProject=chats[0].projectId||'';}
 for(const profile of [...(legacy.profiles||[]),legacy.profile].filter(Boolean))if(profile.baseUrl&&!state.profiles.some(p=>p.id===profile.id||p.name===profile.name&&p.baseUrl===profile.baseUrl))state.profiles.push({...profile,id:profile.id||uid()});
 if(!state.profile.baseUrl&&legacy.profile?.baseUrl){state.profile={...legacy.profile,remember:true};apiKey='';}
 for(const storage of [localStorage,sessionStorage])try{for(const key of Object.keys(storage))if(key.startsWith('lumen.key.')){const base=key.slice('lumen.key.'.length);for(const profile of state.profiles)if(profile.baseUrl===base&&!profile.hasKey)persistence.setKey(profile.id,storage.getItem(key));}}catch{}
 state.profile.id ||= uid();apiKey=getKey(state.profile.id);
 for(const preset of oldPresets)if(!presets.some(p=>JSON.stringify(p)===JSON.stringify(preset)))presets.push(preset);
 if(['light','dark'].includes(uiPrefs.theme))state.theme=uiPrefs.theme;if(typeof uiPrefs.inspector==='boolean')state.inspector=uiPrefs.inspector;
 state.params={...defaults,...current().params,system:sessionSystemPrompt};save();render();
 if(await flushSave()){for(const storage of [localStorage,sessionStorage])try{for(const key of Object.keys(storage))if(key==='lumen.v1'||key==='lumen.presets'||key==='lumen.ui'||key.startsWith('lumen.key.'))storage.removeItem(key);}catch{}toast(ui`已导入 ${chats.length} 个对话`);}
}
function normalizeBase(raw){const u=new URL(raw.trim());if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.search||u.hash)throw new Error(t('请输入完整的 HTTP(S) API 基础地址'));u.pathname=u.pathname.replace(/\/+$/,'').replace(/\/(?:api\/v[01]|v1)(?:\/(?:chat\/completions|models))?$/,'');return u.href.replace(/\/$/,'');}
function errorMessage(status,body,profile=state.profile){const text=localizeError(body?.error?.message||body?.message||'');if(status===404&&isVertexBase(profile.baseUrl))return t('Vertex Express 模型不可用（404）：请重新连接并选择通过检查的模型，或确认账号和地区权限。')+' '+text;if(status===401||status===403)return ui`鉴权失败（${status}）：请检查此服务端的 API Key、访问策略与地址。${text?' '+text:''}`;if(status===404)return t('接口不存在（404）：请核对 API 地址与代理前缀。')+text;if(status===429)return t('接口限流或额度不足（429），稍后手动重试。')+text;return ui`请求失败（${status}）${text?': '+text:''}`;}
async function api(path,payload=null,{profile=state.profile,key=apiKey,base=profile.baseUrl,signal,raw=false,refreshCatalog=false}={}){
 const start=performance.now();const method=payload===null?'GET':'POST';let response;
 try{const normalized=normalizeBase(base);const headers={'Content-Type':'application/json'};if(profile.mode==='direct'&&!profile.hasKey&&!isVertexBase(normalized)){if(key)headers.Authorization='Bearer '+key;response=await fetch(apiURL(normalized,path),{method,headers,body:payload===null?undefined:JSON.stringify(payload),signal,credentials:'omit',redirect:'error'});}else response=await fetch('/api/relay',{method:'POST',headers,body:JSON.stringify({baseUrl:normalized,path,profileId:profile.id,apiKey:key,payload,...(isVertexBase(normalized)?{vertexModel:profile.vertexModel,refreshCatalog}:{})}),signal});
 const ms=Math.round(performance.now()-start);log(path,method,response.status,ms);
 if(!response.ok){let body;const text=await response.text();try{body=JSON.parse(text);}catch{body={message:text.replace(/<[^>]*>/g,'').slice(0,250)};}throw new Error(errorMessage(response.status,body,profile));}
 if(raw)return response;
 const text=await response.text();try{return JSON.parse(text);}catch{throw new Error(t('接口没有返回 JSON。可能输入了网页地址或登录页面，请检查 API 路径。'));}
 }catch(error){if(!response)log(path,method,0,Math.round(performance.now()-start),t('网络请求未完成'));if(error.name==='AbortError')throw error;if(error instanceof TypeError)throw new Error(profile.mode==='direct'?t('浏览器无法连接：可能是 CORS、混合内容、网络或证书问题。可切换“同源转发”后重试。'):t('无法连接工作台转发服务，请检查网络。'));throw error;}
}
function normalizeModels(data,native=false){const list=Array.isArray(data)?data:data.data||data.models;if(!Array.isArray(list))throw new Error(t('接口返回中找不到模型列表（data 或 models）'));const seen=new Set();return list.map(m=>typeof m==='string'?{id:m}:m).map(m=>({id:m.id||m.key||m.model,name:m.display_name||m.name||m.id||m.key,params:m.params_string||m.parameter_size,quant:typeof m.quantization==='object'?m.quantization?.name:m.quantization,size:m.size_bytes||m.size,type:m.type||(/embed/i.test(m.id||m.key||'')?'embedding':'llm'),loaded:(m.loaded_instances||[]).length>0||m.state==='loaded',instances:m.loaded_instances||[],native,raw:m})).filter(m=>m.id&&!seen.has(m.id)&&seen.add(m.id));}
async function discover(automatic=false){
 if(state.connecting)return;readConnectionForm();if(!state.profile.baseUrl){if(!automatic)toast(t('请先输入 API 地址'));return;}
 let base;try{base=normalizeBase(state.profile.baseUrl);}catch(e){state.result=e.message;state.connected=false;if(state.page==='connection')renderPage();return;}
 state.preview=false;state.connecting=true;state.result=t('正在获取模型列表…');state.models=[];state.connected=false;state.native=false;const seq=++discoverSeq;const started=performance.now();storeConnection();if(state.page==='connection')renderPage();
 try{if(!(await flushSave()))throw new Error(t('连接尚未保存，请先重试保存'));const data=await api('/v1/models',null,{signal:AbortSignal.timeout(22000),refreshCatalog:!automatic});if(seq!==discoverSeq)return;state.models=normalizeModels(data);state.vertexCatalogSource=data.catalogSource;state.connected=true;state.latency=Math.round(performance.now()-started);state.model=isVertexBase(base)?(!automatic&&data.requestedModel?data.requestedModel:state.models.some(m=>m.id===current().model)?current().model:''):state.models.some(m=>m.id===current().model)?current().model:state.models.find(m=>m.type==='llm')?.id||'';if(!isVertexBase(base)||state.model)current().model=state.model;state.result=ui`连接成功 · 找到 ${state.models.length} 个模型，耗时 ${state.latency} ms。正在检测原生管理接口…`;storeConnection();if(state.page==='connection')renderPage();
 if(!isGoogleBase(base)&&!isVertexBase(base))try{const native=await api('/api/v1/models',null,{base:state.profile.nativeUrl||base,signal:AbortSignal.timeout(7000)});if(seq!==discoverSeq)return;const models=normalizeModels(native,true);state.native=true;const map=new Map(state.models.map(m=>[m.id,m]));for(const m of models)map.set(m.id,{...(map.get(m.id)||{}),...m});state.models=[...map.values()];}catch{state.native=false;}
 state.result=isVertexBase(base)?ui`${state.models.length} 个候选模型通过连接检查。`:ui`已连接 · ${state.models.length} 个模型`;
 }catch(e){if(seq!==discoverSeq)return;state.connected=false;state.model='';state.models=[];state.result=e.name==='TimeoutError'?t('获取模型超时'):e.message;}
 finally{if(seq===discoverSeq){state.connecting=false;render();if(state.connected)await activateModelConfig(true);if(!automatic)toast(state.connected?t('已获取模型列表'):t('连接失败，请查看具体原因'));}}
}
function disconnect(refresh=true){clearTimeout(sharedTimer);shared={id:'',record:null,remote:null,dirty:{},baseline:{},effective:{},status:'idle',error:'',saving:false};++discoverSeq;state.connected=false;state.connecting=false;state.native=false;state.models=[];state.model='';state.result='';state.preview=false;if(refresh)render();}
function openModal(title,body){lastFocus=document.activeElement;$('#modal-root').innerHTML=`<div class="modal-backdrop"><section class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header class="modal-header"><h2>${title}</h2>${ib(t('关闭弹窗'),'close-modal','close')}</header><div class="modal-body">${body}</div></section></div>`;$('#modal-root').onclick=e=>{if(e.target.classList.contains('modal-backdrop')||e.target.closest('[data-action="close-modal"]'))closeModal();};setTimeout(()=>$('.modal input:not([type=hidden]),.modal textarea,.modal button')?.focus(),20);}
function closeModal(){modalCleanup?.();modalCleanup=null;$('#modal-root').innerHTML='';if(lastFocus?.isConnected)lastFocus.focus();}
function confirmModal(title,text,done){openModal(title,`<p class="page-subtitle">${esc(text)}</p><div class="modal-footer">${button(t('取消'),'close-modal')}${button(t('确认'),'confirm','check','primary')}</div>`);$('[data-action="confirm"]',$('#modal-root')).onclick=()=>{closeModal();done();};}
function inputModal(title,label,value,done){openModal(title,`<div class="field"><label for="modal-input">${label}</label><input id="modal-input" value="${esc(value)}"></div><div class="modal-footer">${button(t('取消'),'close-modal')}${button(t('保存'),'confirm','check','primary')}</div>`);$('[data-action="confirm"]',$('#modal-root')).onclick=()=>{const value=$('#modal-input').value.trim();if(!value)return toast(t('请填写名称'));closeModal();done(value);};}
function pickModel(){if(!state.connected){go('connection');return toast(t('请先连接 API'));}openModal(t('选择模型'),ui`<div class="search-box">${icon('search')}<input id="picker-search" aria-label="筛选模型" placeholder="搜索模型…"></div><div id="picker-list" style="margin-top:12px;max-height:420px;overflow:auto"></div>`);const draw=()=>{const q=$('#picker-search').value.toLowerCase();$('#picker-list').innerHTML=state.models.filter(m=>m.type!=='embedding'&&(m.id+' '+m.name).toLowerCase().includes(q)).map(m=>`<button class="model-option" data-pick="${esc(m.id)}">${icon('box')}<div class="grow"><div class="name">${esc(m.name)}</div><div class="id">${esc(m.id)}</div></div>${m.id===state.model?icon('check'):m.loaded?t('<span class="badge green">已加载</span>'):''}</button>`).join('')||t('<div class="empty-table">没有匹配的聊天模型</div>');$$('[data-pick]',$('#modal-root')).forEach(b=>b.onclick=()=>{closeModal();setModel(b.dataset.pick);});};$('#picker-search').oninput=draw;draw();}
function systemPresets(){const presets=[[t('通用'),t('请准确回答问题。')],[t('简洁'),t('请简洁回答问题。')],[t('空白'),'']];openModal(t('系统提示词模板'),presets.map(([name,text],i)=>`<button class="prompt-preset" data-prompt-preset="${i}">${name}<p>${esc(text||'')}</p></button>`).join(''));$$('[data-prompt-preset]',$('#modal-root')).forEach(b=>b.onclick=()=>{state.params.system=presets[Number(b.dataset.promptPreset)][1];persistParams();closeModal();renderInspector();});}
function buildMessages(messages=current().messages){let valid=messages.filter(m=>!m.error&&m.status!=='pending'&&(m.role!=='assistant'||contentText(m)||m.tool_calls?.length)).map(m=>{const o={role:m.role,content:m.content||''};if(m.tool_calls)o.tool_calls=m.tool_calls;if(m.vertexParts&&isVertexBase(state.profile.baseUrl))o.vertex_parts=m.vertexParts;if(m.tool_call_id)o.tool_call_id=m.tool_call_id;return o;});if(state.params.history>0&&valid.length>state.params.history){let start=valid.length-state.params.history;while(start>0&&valid[start].role!=='user')start--;valid=valid.slice(start);}if(state.params.system.trim())valid.unshift({role:'system',content:state.params.system});return valid;}
function buildPayload(messages=current().messages){
 const p=state.params,payload={model:state.model,messages:buildMessages(messages),stream:p.stream};
 if(p.stream&&p.include_usage)payload.stream_options={include_usage:true};
 for(const name of ['temperature','top_p','presence_penalty','frequency_penalty'])if(p['override_'+name])payload[name]=Number(p[name]);
 if(p.override_max_tokens&&p.max_tokens>0)payload.max_tokens=Number(p.max_tokens);
 if(p.override_seed&&p.seed>=0)payload.seed=Number(p.seed);
 if(p.override_stop)payload.stop=p.stop.trim()?p.stop.split('\n').filter(Boolean):[];
 if(p.extended)for(const name of ['top_k','repeat_penalty'])if(p['override_'+name])payload[name]=Number(p[name]);
 if(p.override_json)payload.response_format={type:p.json?'json_object':'text'};
 if(p.override_reasoning&&p.reasoning!=='default')payload.reasoning_effort=p.reasoning;
 if(p.tools.trim()){const tools=JSON.parse(p.tools);if(!Array.isArray(tools))throw new Error(t('工具定义必须为 JSON 数组'));payload.tools=tools;}
 const extra=JSON.parse(p.extra||'{}');if(!extra||typeof extra!=='object'||Array.isArray(extra))throw new Error(t('额外参数必须为 JSON 对象'));for(const key of ['model','messages','stream','tools'])if(key in extra)throw new Error(ui`额外参数不能覆盖 ${key}`);Object.assign(payload,extra);return payload;
}
function requestPreview(){try{openModal(t('请求预览'),`<pre class="raw-code">${esc(JSON.stringify({...buildPayload(),messages:'…'},null,2))}</pre>`);}catch(e){toast(t('参数 JSON 无效：')+e.message);}}
function composeUserContent(text,attachments){
 if(!text&&!attachments.length)return null;
 const images=attachments.filter(attachment=>attachment.type==='image');
 const docs=attachments.filter(attachment=>attachment.type==='text');
 const combined=text+(docs.length?'\n\n'+docs.map(attachment=>ui`[附件：${attachment.name}]\n${attachment.data}\n[/附件]`).join('\n\n'):'');
 return images.length?[{type:'text',text:combined||t('请分析这些图片。')},...images.map(attachment=>({type:'image_url',image_url:{url:attachment.data}}))]:combined;
}
async function send({regenerateMessages=null}={}){
 if(state.streaming||state.preparing)return;
 if(!state.connected||!state.model){go('connection');return toast(t('请先连接 API 并选择模型'));}
 const text=($('#prompt')?.value??state.draft).trim();
 if(!regenerateMessages&&!text&&!state.attachments.length)return;
 let loreSelection;
 if(!state.preview){state.preparing=true;if($('#send'))$('#send').disabled=true;try{loreSelection=await lorePanel.getSelection();if(!(await activateModelConfig()))return toast(t('共享配置尚未就绪，请先检查右侧同步状态'));if(shared.saving)await new Promise(resolve=>{const wait=setInterval(()=>{if(!shared.saving){clearInterval(wait);resolve();}},25);});if(Object.keys(shared.dirty).length&&!(await flushShared()))return toast(t('参数尚未同步，请处理右侧提示后再发送'));await pullShared();if(shared.status==='conflict'||shared.status==='error')return toast(t('请先处理右侧共享配置的同步提示'));}catch(error){return toast(error.message);}finally{state.preparing=false;if($('#send'))$('#send').disabled=!state.connected||!state.model;}}
 const chat=current();
 if(chat.messages.at(-1)?.tool_calls?.length&&!regenerateMessages)return toast(t('请先提交模型请求的工具执行结果'));
 for(const message of chat.messages)if(message.status==='pending'){message.status='stopped';message.thinking=false;}
 try{buildPayload();}catch(error){return toast(t('参数 JSON 无效：')+error.message);}
 if(regenerateMessages)chat.messages=regenerateMessages;
 else{
  const content=composeUserContent(text,state.attachments);
  chat.messages.push({id:uid(),role:'user',content,created:Date.now()});
  if(chat.title===t('新对话'))chat.title=(text||state.attachments[0]?.name||t('图片对话')).slice(0,25);
 }
 let payload;try{payload=buildPayload(chat.messages);}catch(error){return toast(error.message);}
 const assistant={id:uid(),role:'assistant',content:'',model:state.model,status:'pending',created:Date.now(),startedAt:Date.now(),receivedEvents:0,receivedBytes:0,requestOutputLimit:payload.max_tokens||payload.max_completion_tokens||null};
 if(!state.preview)assistant.generationId=assistant.id;
 const task={chat,assistant,profile:{...state.profile},key:apiKey,preview:state.preview,controller:new AbortController(),persistOutput:false,remote:!state.preview,id:assistant.id};
 chat.params={...state.params};chat.messages.push(assistant);task.savedMessages=structuredClone(chat.messages);generations.set(chat.id,task);
 state.attachments=[];state.draft='';chatDrafts.delete(chat.id);
 const prompt=$('#prompt');if(prompt){prompt.value='';prompt.style.height='';}
 const start=performance.now();reconcileConversation();updateSendUI();renderThinkingDock();conversationScroll?.scrollToResponse(assistant.id);save();
 try{
  if(task.preview){
   const reply=t('演示消息。');
   for(const part of reply.match(/.{1,8}|\n/g)||[]){
    if(task.controller.signal.aborted)throw new DOMException('Stopped','AbortError');
    assistant.content+=part;assistant.receivedEvents++;assistant.lastActivityAt=Date.now();addReceivedText(assistant,part);updateAssistant(assistant,false,chat);await new Promise(r=>setTimeout(r,35));
   }
  }else{
   if(!(await flushSave()))throw new Error(t('对话尚未保存，请先重试保存'));
   try{await generationRequest('/api/generations','POST',{id:assistant.id,chatId:chat.id,messageId:assistant.id,baseUrl:task.profile.baseUrl,profileId:task.profile.id,apiKey:task.key||undefined,payload,loreSelection});}
   catch(error){if(error.httpStatus)throw error;/* An unknown POST result is recovered by task ID, never sent twice. */}
   await followServerGeneration(task);
  }
  if(!task.remote)assistant.status=['length','max_tokens','max_output_tokens'].includes(assistant.finishReason)?'truncated':!assistant.content&&assistant.reasoning&&!assistant.tool_calls?.length?'reasoning_only':'complete';
  if(!assistant.content&&!assistant.reasoning&&!assistant.tool_calls?.length)throw new Error(t('接口未返回任何文本或工具调用'));
 }catch(error){
  assistant.received=receptionStats(assistant);
  if(error.name==='AbortError'){assistant.status='stopped';if(!assistant.content&&!assistant.reasoning)assistant.content=t('生成已停止。');}
  else{const partial=!!assistant.content||!!assistant.reasoning||!!assistant.tool_calls?.length;assistant.interrupted=partial;assistant.error=!partial;assistant.status=partial?'interrupted':'error';assistant.errorInfo=error.message;if(!partial)assistant.content=error.message;}
 }finally{
  assistant.finishedAt=Date.now();assistant.ms=Math.round(performance.now()-start);assistant.thinking=false;if(!task.serverSaved){task.persistOutput=true;save();await flushSave();}
  generations.delete(chat.id);refreshGenerationIndicators();if(task.serverSaved)await refreshSidebar();
  if(state.active===chat.id&&state.page==='chat'){updateAssistant(assistant,true,chat);updateSendUI();renderThinkingDock();}
 }
}
async function generationRequest(path,method='GET',body){
 const response=await fetch(path,{method,headers:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(15000)});
 const result=await response.json();if(!response.ok)throw Object.assign(new Error(localizeError(result.error)||t('生成任务连接失败')),{httpStatus:response.status});return result;
}
async function stopServerGeneration(task){try{await generationRequest('/api/generations/'+task.id+'/stop','POST',{});}catch(error){toast(localizeError(error.message));}}
async function followServerGeneration(task){
 let version=-1,missing=0;
 while(true){
  let snapshot;
  try{snapshot=(await generationRequest('/api/generations/'+task.id+'?after='+version)).task;missing=0;}
  catch(error){
   if(error.httpStatus===404&&++missing>=4)throw new Error(t('生成任务未启动，请手动重试。'));
   task.assistant.reconnecting=true;updateAssistant(task.assistant,false,task.chat);await new Promise(resolve=>setTimeout(resolve,1200));continue;
  }
  version=snapshot.version;const open=task.assistant.reasoningOpen;const visible=task.chat.params?.stream===false&&!snapshot.done?{...snapshot.assistant,content:'',reasoning:'',tool_calls:undefined,vertexParts:undefined}:snapshot.assistant;Object.assign(task.assistant,visible,{reconnecting:false});lorePanel.usageChanged();if(open!==undefined)task.assistant.reasoningOpen=open;
  updateAssistant(task.assistant,false,task.chat);if(!snapshot.done)continue;
  // The server already saved the final reply. Rebase local metadata before
  // loading it, then hydrate the persistence baseline instead of writing it twice.
  if(!(await flushSave())){await new Promise(resolve=>setTimeout(resolve,1200));continue;}
  if(task.chat.id!==snapshot.chatId)return;
  let remote;try{remote=await loadChat(task.chat.id);}catch(error){if(/不存在/.test(error.message)){task.serverSaved=true;return;}await new Promise(resolve=>setTimeout(resolve,1200));continue;}
  persistence.hydrate(remote);const final=remote.messages.find(message=>message.id===task.id);if(final)Object.assign(task.assistant,final);
  remote.messages=remote.messages.map(message=>message.id===task.id?task.assistant:message);Object.assign(task.chat,remote);task.savedMessages=structuredClone(remote.messages);task.serverSaved=true;return;
 }
}
let findingGenerations=false;
async function resumeServerGenerations(){
 if(findingGenerations||persistence.dirty||state.preview)return;findingGenerations=true;
 try{
  const {tasks}=await generationRequest('/api/generations');
  const pending=current().messages?.filter(message=>message.status==='pending'&&message.generationId)||[];
  const candidates=[...tasks];for(const message of pending)if(!candidates.some(task=>task.id===message.generationId))candidates.push({id:message.generationId,chatId:current().id,messageId:message.id});
  for(const entry of candidates){
   if(generations.has(entry.chatId))continue;
   let chat=state.chats.find(c=>c.id===entry.chatId);if(!chat?.messages){try{chat=await loadChat(entry.chatId);}catch{continue;}persistence.hydrate(chat);const index=state.chats.findIndex(c=>c.id===chat.id);if(index>=0)state.chats[index]=chat;else state.chats.push(chat);}
   const assistant=chat.messages.find(message=>message.id===entry.messageId);if(!assistant)continue;
   const task={id:entry.id,chat,assistant,remote:true,persistOutput:false,savedMessages:structuredClone(chat.messages),controller:new AbortController()};generations.set(chat.id,task);refreshGenerationIndicators();updateSendUI();
   if(state.active===chat.id&&state.page==='chat')reconcileConversation();
   (async()=>{try{await followServerGeneration(task);if(!task.serverSaved){task.persistOutput=true;save();await flushSave();}}catch(error){assistant.status='interrupted';assistant.interrupted=true;assistant.errorInfo=error.message;task.persistOutput=true;save();await flushSave();}finally{generations.delete(chat.id);refreshGenerationIndicators();if(state.active===chat.id&&state.page==='chat'){updateAssistant(assistant,true,chat);updateSendUI();renderThinkingDock();}await refreshSidebar();}})();
  }
 }catch{/* Reconnection never creates another model request. */}finally{findingGenerations=false;}
}
const renderedMessages=new WeakMap();
function reconcileConversation(){
 const conversation=$('#conversation');if(!conversation)return;let list=$('#messages');
 if(!list){conversation.replaceChildren();list=document.createElement('div');list.id='messages';list.className='message-list';conversation.append(list);}
 const wanted=new Set(current().messages.map(m=>'msg-'+m.id));for(const el of [...list.children])if(!wanted.has(el.id))el.remove();
 for(let i=0;i<current().messages.length;i++){
  const m=current().messages[i];let el=document.getElementById('msg-'+m.id);
  if(!el){const holder=document.createElement('div');holder.innerHTML=messageHTML(m,i);el=holder.firstElementChild;list.insertBefore(el,list.children[i]||null);renderedMessages.set(el,m);}
  else if(m.role==='user'&&renderedMessages.has(el)&&renderedMessages.get(el)!==m){const holder=document.createElement('div');holder.innerHTML=messageHTML(m,i);const next=holder.firstElementChild;el.replaceWith(next);renderedMessages.set(next,m);}
 }
 const title=$('#chat-title');if(title)title.textContent=current().title;const chats=$('#chat-list');if(chats)chats.innerHTML=chatList();
}
function updateSendUI(){
 const button=$('#send');if(button){button.dataset.action=state.streaming?'stop':'send';button.setAttribute('aria-label',state.streaming?t('停止生成'):t('发送消息'));button.innerHTML=icon(state.streaming?'stop':'send');button.disabled=!state.streaming&&(!state.connected||!state.model);}
 const label=$('.composer-foot>span');if(label?.firstChild?.nodeType===Node.TEXT_NODE)label.firstChild.textContent=state.streaming?t('正在生成'):t('Shift + Enter 换行');
 const size=$('#draft-size');if(size&&state.streaming)size.textContent='';
}
function populateReasoning(detail,m){
 if(!m||!detail.open)return;const pre=$('pre',detail);if(!pre)return;const length=Number(pre.dataset.renderedLength||0),text=m.reasoning||'';
 if(!pre.firstChild||length>text.length){pre.textContent=text;}else if(length<text.length){pre.firstChild.appendData(text.slice(length));}
 pre.dataset.renderedLength=String(text.length);if(m.reasoningScroll&&length===0)pre.scrollTop=m.reasoningScroll;
}
function patchMessageHTML(target,html){
 if(target._renderedHTML===html)return;
 const template=document.createElement('template');template.innerHTML=html;
 const patch=(parent,next)=>{
  for(let i=0;i<next.childNodes.length;i++){
   const source=next.childNodes[i],node=parent.childNodes[i];
   if(!node){parent.append(source.cloneNode(true));continue;}
   if(node.isEqualNode(source))continue;
   if(node.nodeType!==source.nodeType||node.nodeName!==source.nodeName){node.replaceWith(source.cloneNode(true));continue;}
   if(node.nodeType===Node.TEXT_NODE){if(source.data.startsWith(node.data))node.appendData(source.data.slice(node.data.length));else node.data=source.data;continue;}
   if(node.nodeType===Node.ELEMENT_NODE){
    for(const attr of [...node.attributes])if(!source.hasAttribute(attr.name))node.removeAttribute(attr.name);
    for(const attr of source.attributes)if(node.getAttribute(attr.name)!==attr.value)node.setAttribute(attr.name,attr.value);
    patch(node,source);
   }
  }
  while(parent.childNodes.length>next.childNodes.length)parent.lastChild.remove();
 };
 patch(target,template.content);target._renderedHTML=html;
}
function updateAssistant(m,final=false,chat=current()){
 if(state.active!==chat.id||state.page!=='chat')return;
 const el=$('#msg-'+m.id);if(!el){renderMetrics();renderThinkingDock();return;}
 const reading=conversationScroll?.snapshot(),follow=reading?.following;
 let details=$('.reasoning',el);
 if(m.reasoning&&!details){details=document.createElement('details');details.className='reasoning';details.dataset.reasoningId=m.id;details.innerHTML=t('<summary><span>思考过程</span></summary><pre></pre>');details.open=!!m.reasoningOpen;el.insertBefore(details,$('.message-content',el));}
 if(details){const span=$('summary span',details);const title=m.thinking?t('思考过程 · 正在接收'):t('思考过程');if(span.textContent!==title)span.textContent=title;if(details.open){const pre=$('pre',details),atEnd=pre.scrollHeight-pre.scrollTop-pre.clientHeight<30,scroll=pre.scrollTop;populateReasoning(details,m);pre.scrollTop=atEnd?pre.scrollHeight:scroll;}}
 const content=$('.message-content',el);
 content.classList.remove('streaming-text');content.classList.toggle('cursor',!final&&!!m.content);
 patchMessageHTML(content,messageBodyHTML(m));
 if(!final&&m.content){
  let tail=content.lastChild;while(tail?.lastChild)tail=tail.lastChild;
  if(tail?.nodeType===Node.TEXT_NODE){
   const range=document.createRange();range.setStart(tail,tail.length);range.collapse(true);
   const caret=range.getClientRects()[0],bounds=content.getBoundingClientRect();
   if(caret){content.style.setProperty('--cursor-x',Math.max(0,caret.right-bounds.left)+'px');content.style.setProperty('--cursor-y',Math.max(0,Math.min(content.clientHeight-16,caret.top-bounds.top))+'px');}
  }
 }
 if(!final){
  const received=$('.received-label',el),chars=$('.received-chars',el);if(received)received.textContent=t('已接收 ')+receptionLabel(m);if(chars)chars.textContent=receptionStats(m).chars.toLocaleString()+t(' 字符');
 }else{
  const holder=document.createElement('div');holder.innerHTML=messageHTML(m,current().messages.length-1);const fresh=holder.firstElementChild;
  $('.message-head',el).innerHTML=$('.message-head',fresh).innerHTML;$('.message-meta',el).innerHTML=$('.message-meta',fresh).innerHTML;
  $('.completion-notice',el)?.remove();const notice=$('.completion-notice',fresh);if(notice)el.insertBefore(notice,$('.message-meta',el));
 }
 renderMetrics();renderThinkingDock();conversationScroll?.updateSpace();if(follow)scrollBottom();else if(reading)conversationScroll?.restorePosition(reading.top);
}

function bindConversationScroll(previous){
 conversationScroll?.destroy();
 const c=$('#conversation');conversationScroll=null;if(!c)return;
 const sameChat=previous?.chat===c.dataset.chat;
 const latest=current().messages.findLast(m=>m.role==='assistant')||current().messages.findLast(m=>m.role==='user');
 let anchorId=sameChat?previous.anchorId||latest?.id:latest?.id;
 let following=sameChat?previous.following:false,lastTop=c.scrollTop,touchY=null,observedList=null;
 const atBottom=()=>c.scrollHeight-c.scrollTop-c.clientHeight<=1;
 const scrollTo=top=>{c.scrollTo({top,behavior:'instant'});lastTop=c.scrollTop;};
 const observer=new ResizeObserver(()=>updateSpace());
 // Reserve just enough room for a short or empty reply to start near the top.
 // The reserved space shrinks as the reply grows, without enabling auto-follow.
 function updateSpace(){
  const list=$('#messages',c),message=anchorId&&document.getElementById('msg-'+anchorId);
  let space=$('.conversation-end-space',c);
  if(!list||!message){if(space)space.style.height='0px';return;}
  if(observedList!==list){if(observedList)observer.unobserve(observedList);observer.observe(list);observedList=list;}
  if(!space){space=document.createElement('div');space.className='conversation-end-space';space.setAttribute('aria-hidden','true');c.append(space);}
  const remaining=list.getBoundingClientRect().bottom-message.getBoundingClientRect().top;
  const height=Math.max(0,Math.ceil(c.clientHeight-20-remaining));
  if(space.style.height!==height+'px')space.style.height=height+'px';
 }
 const scrollToResponse=id=>{
  anchorId=id||current().messages.findLast(m=>m.role==='assistant')?.id;following=false;updateSpace();
  const message=anchorId&&document.getElementById('msg-'+anchorId);
  scrollTo(message?c.scrollTop+message.getBoundingClientRect().top-c.getBoundingClientRect().top-20:0);
 };
 const onIntent=direction=>{if(direction<0)following=false;else if(direction>0)following=atBottom();};
 c.addEventListener('wheel',e=>onIntent(e.deltaY),{passive:true});
 c.addEventListener('touchstart',e=>{touchY=e.touches[0]?.clientY??null;},{passive:true});
 c.addEventListener('touchmove',e=>{const y=e.touches[0]?.clientY;if(touchY!==null&&y!==undefined)onIntent(touchY-y);touchY=y??null;},{passive:true});
 c.addEventListener('touchend',()=>{touchY=null;},{passive:true});
 c.addEventListener('touchcancel',()=>{touchY=null;},{passive:true});
 c.tabIndex=0;
 c.addEventListener('keydown',e=>{if(e.target.closest('input,textarea,select,[contenteditable]'))return;if(['ArrowUp','PageUp','Home'].includes(e.key)||(e.key===' '&&e.shiftKey))onIntent(-1);else if(['ArrowDown','PageDown','End',' '].includes(e.key))onIntent(1);});
 c.addEventListener('scroll',()=>{const top=c.scrollTop;if(top!==lastTop)following=top>lastTop&&atBottom();lastTop=top;},{passive:true});
 observer.observe(c);updateSpace();
 conversationScroll={element:c,restorePosition:top=>{if(Math.abs(c.scrollTop-top)>.5)scrollTo(top);},get following(){return following;},snapshot:()=>({chat:c.dataset.chat,top:c.scrollTop,following,anchorId}),scrollToBottom:()=>scrollTo(c.scrollHeight),scrollToResponse,updateSpace,destroy:()=>observer.disconnect()};
 if(sameChat)scrollTo(previous.top);else scrollToResponse(anchorId);
}
function scrollBottom(){conversationScroll?.scrollToBottom();}
function retry(){if(state.streaming)return;const messages=[...current().messages];while(messages.at(-1)?.role==='assistant')messages.pop();send({regenerateMessages:messages});}
function regenerate(id){if(state.streaming)return toast(t('请先停止生成'));const i=current().messages.findIndex(m=>m.id===id);send({regenerateMessages:current().messages.slice(0,i)});}
function editMessage(id){if(state.streaming)return toast(t('请先停止生成'));const i=current().messages.findIndex(m=>m.id===id),m=current().messages[i];if(Array.isArray(m.content))return toast(t('带图片的消息请复制文字后重新发送'));openModal(t('编辑并重新生成'),ui`<div class="field"><textarea id="edit-text" style="min-height:180px">${esc(m.content)}</textarea></div><p class="hint">提交后会从这条消息重新生成，后续消息将移除。</p><div class="modal-footer">${button(t('取消'),'close-modal')}${button(t('重新生成'),'confirm','refresh','primary')}</div>`);$('[data-action="confirm"]',$('#modal-root')).onclick=()=>{const text=$('#edit-text').value.trim();if(!text)return;const messages=current().messages.slice(0,i);messages.push({...m,content:text});closeModal();send({regenerateMessages:messages});};}
function toolResult(){if(state.streaming)return toast(t('请等待当前生成结束'));const last=current().messages.at(-1);if(!last?.tool_calls?.length)return;openModal(t('提交工具执行结果'),last.tool_calls.map((t,i)=>ui`<div class="field"><label>${esc(t.function.name)}</label><pre class="raw-code">${esc(t.function.arguments)}</pre><textarea data-tool-index="${i}" placeholder="粘贴你执行此工具得到的结果"></textarea></div>`).join('')+`<div class="modal-footer">${button(t('取消'),'close-modal')}${button(t('提交并继续'),'confirm','send','primary')}</div>`);$('[data-action="confirm"]',$('#modal-root')).onclick=()=>{const results=$$('[data-tool-index]',$('#modal-root')).map(el=>el.value);if(results.some(v=>!v.trim()))return toast(t('请填写所有工具的执行结果'));const messages=[...current().messages,...last.tool_calls.map((t,i)=>({id:uid(),role:'tool',content:results[i],tool_call_id:t.id}))];closeModal();send({regenerateMessages:messages});};}
async function manageModel(id,forceLoad=false){if(state.preview)return toast(t('演示模式下不可用'));if(!state.native)return toast(t('未检测到 LM Studio 原生管理接口'));if(generations.size)return toast(t('请先停止生成再管理模型'));if(state.busyModel)return;const m=state.models.find(m=>m.id===id);if(forceLoad&&m?.loaded)return toast(t('模型已加载，请先卸载'));state.busyModel=id;if(state.page==='models')renderPage();const base=state.profile.nativeUrl||state.profile.baseUrl;try{if(m?.loaded&&!forceLoad){for(const instance of m.instances)await api('/api/v1/models/unload',{instance_id:instance.id},{base});toast(t('模型已卸载'));}else{const p=state.params;const payload={model:id,echo_load_config:true};for(const key of loadKeys)if(p['override_'+key]&&(key!=='num_experts'||p.num_experts>0))payload[key]=p[key];await api('/api/v1/models/load',payload,{base});toast(t('模型加载成功'));}const data=await api('/api/v1/models',null,{base});state.models=normalizeModels(data,true);state.model=id;current().model=id;if(shared.record)applySharedRecord(shared.record);renderMetrics();}catch(e){toast(e.message);}finally{state.busyModel='';save();render();}}
function downloadModal(){if(!state.native||state.preview)return toast(t('模型下载接口不可用'));openModal(t('下载模型'),ui`<div class="field"><label>模型目录 ID 或 Hugging Face 链接</label><input id="download-model-id" placeholder="openai/gpt-oss-20b"></div><div class="field"><label>量化</label><input id="download-quant" placeholder="Q4_K_M"></div><div class="modal-footer">${button(t('取消'),'close-modal')}${button(t('开始下载'),'confirm','download','primary')}</div>`);$('[data-action="confirm"]',$('#modal-root')).onclick=async()=>{const model=$('#download-model-id').value.trim(),quantization=$('#download-quant').value.trim();if(!model)return toast(t('请输入模型 ID 或链接'));const b=$('[data-action="confirm"]',$('#modal-root'));b.disabled=true;try{const job=await api('/api/v1/models/download',{model,...(quantization?{quantization}:{})},{base:state.profile.nativeUrl||state.profile.baseUrl});state.jobs.unshift({...job,model});closeModal();go('models');toast(t('已提交服务端下载任务'));}catch(e){toast(e.message);b.disabled=false;}};}
async function refreshJob(id){const j=state.jobs.find(j=>j.job_id===id);try{Object.assign(j,await api('/api/v1/models/download/status/'+encodeURIComponent(id),null,{base:state.profile.nativeUrl||state.profile.baseUrl}));j.percent=j.total_size_bytes?Math.round(j.downloaded_bytes/j.total_size_bytes*100):null;renderPage();}catch(e){toast(e.message);}}
function embeddingsModal(){if(!state.connected||state.preview)return toast(t('请先连接 API'));const models=state.models.filter(m=>m.type==='embedding');openModal(t('嵌入接口测试'),ui`<div class="field"><label>嵌入模型</label><select id="embedding-model">${models.map(m=>`<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('')}</select></div>${!models.length?t('<p class="hint">模型列表中未发现嵌入模型。</p>'):''}<div class="field"><label>输入文本</label><textarea id="embedding-input" placeholder="输入文本"></textarea></div>${button(t('生成嵌入'),'embed','code','primary')}<div id="embedding-result"></div>`);$('[data-action="embed"]',$('#modal-root')).onclick=async e=>{const model=$('#embedding-model').value,input=$('#embedding-input').value;if(!model||!input.trim())return toast(t('请选择嵌入模型并填写文本'));e.currentTarget.disabled=true;try{const result=await api('/v1/embeddings',{model,input});$('#embedding-result').innerHTML=ui`<div class="hint" style="margin-top:15px">维度：${result.data?.[0]?.embedding?.length||0}</div><pre class="raw-code">${esc(JSON.stringify(result,null,2))}</pre>`;}catch(error){toast(error.message);}finally{$('[data-action="embed"]',$('#modal-root')).disabled=false;}};}
async function exportData(all){try{let projects=state.projects,chats=[current()];if(all){const response=await fetch('/api/workspace',{cache:'no-store'});if(!response.ok)throw new Error(t('导出失败'));const record=await response.json();const projectMap=new Map(record.data.projects.map(p=>[p.id,p]));for(const project of state.projects)projectMap.set(project.id,project);projects=[...projectMap.values()];const map=new Map(record.data.chats.map(c=>[c.id,c]));for(const c of state.chats)if(Array.isArray(c.messages)){const {_etag,...chat}=c;map.set(c.id,chat);}chats=[...map.values()];}const data={format:'lumen-studio',version:2,projects:all?projects:projects.filter(p=>p.id===current().projectId),chats,exported:new Date().toISOString()};download(JSON.stringify(data,null,2),all?'lumen-all-chats.json':'lumen-'+current().title+'.json');}catch(error){toast(localizeError(error.message));}}
function download(text,name){const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name.replace(/[<>:"/\\|?*]/g,'-');a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
async function copy(text){try{await navigator.clipboard.writeText(text);toast(t('已复制'));}catch{toast(t('浏览器禁止剪贴板访问，请手动选择复制'));}}
$('#file-input').onchange=async e=>{const files=[...e.target.files];try{if(state.attachments.length+files.length>6)throw new Error(t('每条消息最多 6 个附件'));for(const file of files){if(file.size>8*1024**2)throw new Error(t('单个附件不能超过 8 MB'));if(file.type.startsWith('image/')){if(!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type))throw new Error(t('图片请使用 PNG、JPEG、WebP 或 GIF'));const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});state.attachments.push({name:file.name,type:'image',data});}else{if(file.size>200000)throw new Error(t('文本附件请控制在 200 KB 内'));state.attachments.push({name:file.name,type:'text',data:await file.text()});}}state.draft=$('#prompt')?.value||'';renderPage();}catch(error){toast(error.message);}finally{e.target.value='';}};
$('#import-input').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>20*1024**2)throw new Error(t('备份文件过大'));const data=JSON.parse(await file.text());if(data.format!=='lumen-studio'||!Array.isArray(data.chats)||!data.chats.every(c=>typeof c.title==='string'&&Array.isArray(c.messages)))throw new Error(t('不是有效的 Lumen Studio 会话备份'));const projectMap=new Map(),importedProjects=(Array.isArray(data.projects)?data.projects:[]).filter(p=>typeof p.id==='string'&&typeof p.name==='string'&&p.name.trim()).map(p=>{const id=uid();projectMap.set(p.id,id);return {id,name:p.name.slice(0,100),created:Number(p.created)||Date.now(),path:'projects/'+id};});const chats=data.chats.map(c=>({id:uid(),projectId:projectMap.get(c.projectId)||(state.activeProject==='*'?'':state.activeProject),title:c.title.slice(0,100),created:Number(c.created)||Date.now(),model:typeof c.model==='string'?c.model:'',params:{...defaults,...Object.fromEntries(Object.entries(c.params||{}).filter(([k])=>k in defaults))},messages:c.messages.filter(m=>['user','assistant','tool','system'].includes(m.role)).map(m=>({...m,id:uid(),content:typeof m.content==='string'?m.content:Array.isArray(m.content)?m.content.filter(p=>p.type==='text'&&typeof p.text==='string'||p.type==='image_url'&&/^data:image\/(?:png|jpeg|webp|gif);base64,/.test(p.image_url?.url||'')):''}))}));state.projects.push(...importedProjects);state.chats.unshift(...chats);if(chats.length){state.active=chats[0].id;state.activeProject=chats[0].projectId||'';}state.params={...defaults,...current().params,system:sessionSystemPrompt};save();go('chat');toast(ui`已导入 ${chats.length} 个对话`);}catch(error){toast(error.message);}finally{e.target.value='';}};
function startDemo(){if(state.streaming)return toast(t('请先停止生成'));state.preview=true;state.connected=true;state.native=false;state.latency=0;state.models=[{id:'demo/local-model',name:t('界面演示模型'),type:'llm',params:'—',loaded:false,native:false}];state.model='demo/local-model';state.inspector=true;go('chat');toast(t('已进入演示模式'));}
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeModal();$('#shell')?.classList.remove('show-sidebar','show-inspector');}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='n'){e.preventDefault();$('[data-action="new-chat"]')?.click();}if(e.key==='Tab'&&$('.modal')){const items=$$('button,input,textarea,select,a[href]',$('.modal')).filter(el=>!el.disabled&&el.offsetParent!==null);if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0].focus();}}});
window.addEventListener('beforeunload',event=>{for(const task of generations.values()){if(task.remote)continue;task.persistOutput=true;task.controller.abort();const m=task.assistant;if(m.status==='pending'){m.status='stopped';m.thinking=false;save();}}persistence.flush({keepalive:true});if(persistence.dirty){event.preventDefault();event.returnValue='';}});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')persistence.flush({keepalive:true});});

function modelIdentity(){try{return state.connected&&state.model&&!state.preview?JSON.stringify([normalizeBase(state.profile.baseUrl),state.model]):'';}catch{return '';}}
function hostLoadConfig(){const model=state.models.find(m=>m.id===state.model);const instance=model?.instances?.find(i=>i.id===state.model)||model?.instances?.[0];return Object.fromEntries(loadKeys.filter(k=>instance?.config?.[k]!==undefined).map(k=>[k,instance.config[k]]));}
function sharedBanner(){
 const available=!!modelIdentity(),labels={idle:t('未连接'),loading:t('读取中'),synced:shared.record?.revision?'v'+shared.record.revision:t('默认'),dirty:t('待同步'),saving:t('同步中'),conflict:t('冲突'),error:t('失败')};
 return ui`<section class="shared-config" id="shared-config-status"><div class="row between"><strong class="small">${icon('globe')} 共享参数</strong><span class="badge ${shared.status==='synced'?'green':''}">${esc(labels[shared.status]||labels.idle)}</span></div>${available?`<div class="row shared-actions">${button(t('刷新'),'refresh-config','refresh','ghost')}${button(t('导入'),'import-config','upload','ghost')}${!shared.record?.revision?button(t('共享'),'publish-config','globe','ghost'):''}</div>`:''}${shared.error?`<p class="hint" style="color:var(--red)">${esc(shared.error)}</p>`:''}${shared.status==='conflict'?`<div class="row shared-actions">${button(t('采用共享版本'),'accept-shared','refresh')}${button(t('保留修改'),'overwrite-shared','upload')}</div>`:shared.status==='error'&&Object.keys(shared.dirty).length?button(t('重试'),'overwrite-shared','refresh'):''}</section>`;
}
function renderSharedBanner(){const el=$('#shared-config-status');if(el)el.outerHTML=sharedBanner();}
async function configRequest(method='GET',data){const source=normalizeBase(state.profile.baseUrl),model=state.model;const response=await fetch('/api/model-config'+(method==='GET'?'?'+new URLSearchParams({source,model}):''),{method,headers:{'Content-Type':'application/json'},body:method==='GET'?undefined:JSON.stringify({source,model,...data}),signal:AbortSignal.timeout(10000)});let result;try{result=await response.json();}catch{throw new Error(t('共享配置不可用，请重启服务'));}if(!response.ok&&response.status!==409)throw new Error(localizeError(result.error)||t('无法访问共享配置服务'));return {status:response.status,...result};}
function applySharedRecord(record){shared.record=record;const effective={...defaults,...hostLoadConfig(),...record.params,...shared.dirty,system:sessionSystemPrompt};shared.effective={...effective};state.params=effective;const changed=JSON.stringify(current().params)!==JSON.stringify(effective);current().params={...effective};if(changed)save();syncParameterControls();renderSharedBanner();renderMetrics();}
function syncParameterControls(){syncPromptPresetSelection();for(const el of $$('[data-param]')){const value=state.params[el.dataset.param];if(document.activeElement===el)continue;if(el.type==='checkbox')el.checked=!!value;else el.value=el.type==='number'?parameterValue(el.dataset.param):value??'';if(configurableParams.includes(el.dataset.param))el.disabled=!state.params['override_'+el.dataset.param];}for(const el of $$('[data-range]'))if(document.activeElement!==el){el.value=state.params[el.dataset.range];el.disabled=!state.params['override_'+el.dataset.range];}for(const b of $$('[data-override]')){const enabled=!!state.params['override_'+b.dataset.override];b.classList.toggle('overridden',enabled);b.setAttribute('aria-pressed',String(enabled));b.textContent=enabled?t('恢复默认'):Object.hasOwn(hostLoadConfig(),b.dataset.override)?t('自定义'):t('自定义');}}
async function activateModelConfig(force=false){
 const id=modelIdentity();if(!id){renderSharedBanner();return false;}
 if(shared.id===id&&shared.record&&!force){applySharedRecord(shared.record);return true;}
 if(shared.id!==id){clearTimeout(sharedTimer);shared={id,record:null,remote:null,dirty:{},baseline:{},effective:{},status:'loading',error:'',saving:false};}else shared.status='loading';renderSharedBanner();
 try{const result=await configRequest();if(id!==modelIdentity()||id!==shared.id)return false;shared.status='synced';shared.error='';applySharedRecord(result.record);return true;}catch(e){if(shared.id===id){shared.status='error';shared.error=e.message;renderSharedBanner();}return false;}
}
function scheduleSharedSave(){
 if(!modelIdentity()||shared.id!==modelIdentity()||!shared.record)return;
 for(const key of Object.keys(defaults)){if(key==='system')continue;if(state.params[key]!==shared.effective[key]){if(!Object.hasOwn(shared.baseline,key))shared.baseline[key]=shared.record.params[key];shared.dirty[key]=state.params[key];shared.effective[key]=state.params[key];}}
 if(!Object.keys(shared.dirty).length)return;
 shared.status=shared.status==='conflict'?'conflict':'dirty';shared.error='';renderSharedBanner();clearTimeout(sharedTimer);if(shared.status!=='conflict')sharedTimer=setTimeout(()=>flushShared(),500);
}
async function flushShared(force=false){
 clearTimeout(sharedTimer);if(!Object.keys(shared.dirty).length)return true;
 if(shared.saving)return false;if(shared.status==='conflict'&&!force)return false;
 const identity=shared.id,patch={...shared.dirty},baseline={...shared.baseline};shared.saving=true;shared.status='saving';renderSharedBanner();
 try{let result=await configRequest('PATCH',{revision:shared.record?.revision||0,patch});if(identity!==shared.id)return false;
  if(result.status===409){const conflict=Object.keys(patch).some(k=>JSON.stringify(result.record.params[k])!==JSON.stringify(baseline[k]));if(conflict&&!force){shared.remote=result.record;shared.status='conflict';shared.error=t('配置冲突');return false;}shared.record=result.record;result=await configRequest('PATCH',{revision:result.record.revision,patch});if(identity!==shared.id)return false;if(result.status===409){shared.remote=result.record;shared.status='conflict';shared.error=t('配置已更新，请重试');return false;}}
  for(const k of Object.keys(patch))if(shared.dirty[k]===patch[k]){delete shared.dirty[k];delete shared.baseline[k];}
  shared.status=Object.keys(shared.dirty).length?'dirty':'synced';shared.error='';shared.remote=null;applySharedRecord(result.record);return true;
 }catch(e){if(identity===shared.id){shared.status='error';shared.error=e.message;}return false;}
 finally{if(identity===shared.id){shared.saving=false;renderSharedBanner();if(shared.status==='dirty')sharedTimer=setTimeout(()=>flushShared(),300);}}
}
async function pullShared(){if(!modelIdentity()||shared.id!==modelIdentity()||shared.saving||shared.status==='loading')return;const id=shared.id;try{const result=await configRequest();if(id!==shared.id||id!==modelIdentity())return;if(result.record.revision!==(shared.record?.revision||0)){if(Object.keys(shared.dirty).length){shared.remote=result.record;const conflicts=Object.keys(shared.dirty).some(k=>JSON.stringify(result.record.params[k])!==JSON.stringify(shared.baseline[k]));if(conflicts){shared.status='conflict';shared.error=t('配置冲突');renderSharedBanner();}else{shared.record=result.record;applySharedRecord(result.record);}}else{shared.status='synced';shared.error='';applySharedRecord(result.record);}}else if(shared.status==='error'&&!Object.keys(shared.dirty).length){shared.status='synced';shared.error='';applySharedRecord(result.record);}}catch(e){if(id===shared.id&&shared.status!=='conflict'){shared.status='error';shared.error=e.message;renderSharedBanner();}}}
async function publishCurrentConfig(){if(!modelIdentity())return toast(t('请先连接并选择模型'));if(!shared.record&&!(await activateModelConfig()))return;for(const key of Object.keys(defaults)){if(key==='system')continue;shared.baseline[key]=shared.record.params[key];shared.dirty[key]=state.params[key];}shared.status='dirty';if(await flushShared())toast(t('参数已共享'));}
let hostRefreshAt=0,hostRefreshing=false;
async function refreshHostConfig(silent=false){if(!state.native||!state.connected||state.preview){if(!silent)toast(t('当前接口未开放 LM Studio 原生模型信息'));return;}if(hostRefreshing)return;hostRefreshing=true;const identity=modelIdentity();try{const result=await api('/api/v1/models',null,{base:state.profile.nativeUrl||state.profile.baseUrl,signal:AbortSignal.timeout(8000)});if(identity!==modelIdentity())return;state.models=normalizeModels(result,true);hostRefreshAt=Date.now();if(shared.record)applySharedRecord(shared.record);else{state.params={...state.params,...hostLoadConfig()};syncParameterControls();renderMetrics();}if(!silent)toast(t('配置已更新'));}catch(e){if(!silent)toast(e.message);}finally{hostRefreshing=false;}}
function latestAssistant(){const messages=current().messages;for(let i=messages.length-1;i>=0;i--)if(messages[i].role==='assistant')return messages[i];}
function receptionLabel(message){const stats=receptionStats(message);return `${stats.exact?'':'≈ '}${stats.tokens.toLocaleString()} tokens${stats.exact?'':t('（估算）')}`;}
function conversationReceived(){let tokens=0,exact=true;for(const message of current().messages)if(message.role==='assistant'){const stats=receptionStats(message);tokens+=stats.tokens;exact=exact&&stats.exact;}return `${exact?'':'≈ '}${tokens.toLocaleString()} tokens`;}
function thinkingDockHTML(){const m=latestAssistant();if(!m||(!state.streaming&&!m.reasoning&&!m.interrupted&&m.status!=='truncated'))return '';return ui`<section class="thinking-dock" data-message="${m.id}" aria-label="模型接收状态"><div class="row between"><span class="row"><span class="activity-dot ${state.streaming?'active':''}"></span><strong class="thinking-status"></strong><small class="thinking-elapsed muted"></small></span><button class="thinking-expand" data-action="show-thinking">展开思考 ${icon('chevron')}</button></div><div class="thinking-preview"></div><div class="thinking-reception muted"></div></section>`;}
function renderThinkingDock(){
 const scroll=conversationScroll,reading=scroll?.element===$('#conversation')?scroll.snapshot():null;
 drawThinkingDock();
 if(reading){scroll.updateSpace();if(reading.following)scroll.scrollToBottom();else scroll.restorePosition(reading.top);}
}
function drawThinkingDock(){
 const slot=$('#thinking-slot');if(!slot)return;const m=latestAssistant(),show=m&&(state.streaming||m.reasoning||m.interrupted||m.status==='truncated');if(!show){slot.innerHTML='';return;}
 if($('.thinking-dock',slot)?.dataset.message!==m.id)slot.innerHTML=thinkingDockHTML();const dock=$('.thinking-dock',slot);if(!dock)return;
 const live=state.streaming&&m.status==='pending';const status=m.reconnecting?t('正在重新连接生成任务'):m.status==='truncated'?t('输出达到接口限制'):m.status==='interrupted'?t('连接中断 · 内容已保留'):m.status==='stopped'?t('已停止生成'):live?(m.tool_calls?.length?t('正在接收工具调用'):m.thinking||m.reasoning&&!m.content?t('模型正在思考'):m.content?t('正在接收回答'):m.receivedBytes?t('接收中'):m.connectedAt?t('等待输出'):t('等待响应')):m.status==='reasoning_only'?t('仅返回思考'):t('思考已完成');
 $('.thinking-status',dock).textContent=status;$('.activity-dot',dock).classList.toggle('active',live);
 $('.thinking-elapsed',dock).textContent=(live?Math.max(0,(Date.now()-(m.startedAt||m.created))/1000).toFixed(0):((m.ms||0)/1000).toFixed(1))+' s';
 $('.thinking-expand',dock).hidden=!m.reasoning;
 const preview=(m.reasoningPreview??m.reasoning?.slice(-240))?.replace(/\s+/g,' ').trim();dock.dataset.collapsed=String(!live||!m.thinking);$('.thinking-preview',dock).hidden=!(live&&m.thinking);$('.thinking-preview',dock).textContent=preview?preview.slice(-200):m.errorInfo|| (live?t('等待输出…'):t('无思考内容'));
 const received=receptionStats(m);$('.thinking-reception',dock).textContent=ui`已接收 ${receptionLabel(m)} · ${received.chars.toLocaleString()} 字符 · ${received.events.toLocaleString()} 个流事件`+(live&&m.lastActivityAt?' · '+Math.max(0,Math.floor((Date.now()-m.lastActivityAt)/1000))+t(' 秒前收到数据'):'');
}
function showThinking(){const m=latestAssistant();if(!m?.reasoning)return;m.reasoningOpen=true;let detail=$(`[data-reasoning-id="${m.id}"]`);if(!detail){renderPage();detail=$(`[data-reasoning-id="${m.id}"]`);}if(detail){detail.open=true;populateReasoning(detail,m);const c=$('#conversation');c.scrollTo({top:c.scrollTop+detail.getBoundingClientRect().top-c.getBoundingClientRect().top-20,behavior:'instant'});}}
function captureReasoningUI(){for(const detail of $$('.reasoning')){const m=current().messages.find(m=>m.id===detail.dataset.reasoningId);if(m){m.reasoningOpen=detail.open;m.reasoningScroll=$('pre',detail)?.scrollTop||0;}}}
function completionNotice(m){if(m.role!=='assistant')return '';let text='';if(m.stopReason==='output_limit')text=t('回答与思考已达到预估 30,000 token，已自动停止。');else if(m.status==='truncated')text=ui`输出未完成 · ${m.finishReason||'length'}`;else if(m.interrupted)text=m.errorInfo||t('连接中断');else if(m.status==='reasoning_only')text=t('仅返回思考');else if(m.finishReason==='content_filter')text=t('输出已停止 · content_filter');return text?`<div class="completion-notice" role="status">${icon('info')}<div class="grow">${esc(text)}</div>${!state.streaming?button(t('继续生成'),'continue-output','send'):''}</div>`:'';}
function continueOutput(){if(state.streaming||state.preparing)return;const m=latestAssistant();if(!m)return;const messages=[...current().messages];messages.push({id:uid(),role:'user',content:m.content?t('请从上一次中断的位置继续完成回答，不要重复已经输出的内容。'):t('请继续完成原问题，并给出最终回答。'),created:Date.now()});send({regenerateMessages:messages});}
document.addEventListener('toggle',event=>{const detail=event.target;if(!detail.matches?.('details.reasoning'))return;const m=current().messages.find(m=>m.id===detail.dataset.reasoningId);if(m){m.reasoningOpen=detail.open;if(detail.open)populateReasoning(detail,m);else{const pre=$('pre',detail);pre.replaceChildren();pre.dataset.renderedLength='0';}}},true);
document.addEventListener('scroll',event=>{const pre=event.target;if(!pre.matches?.('.reasoning pre'))return;const m=current().messages.find(m=>m.id===pre.closest('.reasoning').dataset.reasoningId);if(m)m.reasoningScroll=pre.scrollTop;},true);
setInterval(()=>{if(state.streaming&&document.visibilityState!=='hidden')renderThinkingDock();},1000);
function usageStats(usage){if(!usage)return {cached:null,prompt:null,total:null};const n=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0?value:null;const prompt=n(usage.prompt_tokens??usage.input_tokens),out=n(usage.completion_tokens??usage.output_tokens);return {cached:n(usage.prompt_tokens_details?.cached_tokens??usage.input_tokens_details?.cached_tokens??usage.prompt_cache_hit_tokens??usage.cache_read_input_tokens??usage.cached_tokens),prompt,total:n(usage.total_tokens)??(prompt!==null&&out!==null?prompt+out:null)};}
function metricValues(){const message=[...current().messages].reverse().find(m=>m.role==='assistant'&&!m.error&&(!state.model||m.model===state.model)),usage=usageStats(message?.usage);const actual=hostLoadConfig();const model=state.models.find(m=>m.id===state.model);const cache=usage.cached===null?t('未返回'):usage.cached.toLocaleString()+' tokens'+(usage.prompt>0?' · '+(usage.cached/usage.prompt*100).toFixed(1)+'%':'');const used=usage.total===null?t('未返回'):usage.total.toLocaleString();const window=actual.context_length?actual.context_length.toLocaleString()+' tokens':state.connected?t('服务端未返回'):t('等待连接');return {cache,used,window,context:actual.context_length||null,multiple:(model?.instances?.length||0)>1};}
function metricsHTML(){const m=metricValues();return ui`<div class="request-metrics" id="request-metrics" aria-live="polite"><span class="current-received" title="输出用量">已接收 <b>${receptionLabel(latestAssistant())}</b></span><span title="累计用量">对话累计 <b>${conversationReceived()}</b></span><span title="缓存命中">${icon('bolt')}缓存命中 <b>${esc(m.cache)}</b></span><span title="输入和输出用量">本次用量 <b>${esc(m.used)}</b></span><span title="上下文窗口${m.multiple?t(' · 首个实例'):''}">窗口 <b>${esc(m.window)}${m.multiple?t(' · 多实例'):''}</b></span></div>`;}
function renderMetrics(){const el=$('#request-metrics');if(el)el.outerHTML=metricsHTML();}
function importModelConfig(){if(!modelIdentity())return toast(t('请先连接模型'));const input=document.createElement('input');input.type='file';input.accept='.json';input.onchange=async()=>{try{const f=input.files[0];if(!f)return;if(f.size>2*1024**2)throw new Error(t('预设文件请控制在 2 MB 内'));const parsed=JSON.parse(await f.text());const params=parseModelPreset(parsed);if(!Object.keys(params).length)throw new Error(t('预设里没有识别到可同步的参数'));openModal(t('导入并共享模型配置'),`<p class="hint"></p><pre class="raw-code">${esc(JSON.stringify(params,null,2))}</pre><div class="modal-footer">${button(t('取消'),'close-modal')}${button(t('发布这些参数'),'confirm','upload','primary')}</div>`);$('.modal [data-action="confirm"]').onclick=async()=>{if(!shared.record&&!(await activateModelConfig()))return;for(const [key,value]of Object.entries(params)){if(key==='system'){sessionSystemPrompt=value;selectedPromptPreset='';state.params.system=value;current().params={...state.params};save();continue;}shared.baseline[key]=shared.record.params[key];shared.dirty[key]=value;}shared.status='dirty';closeModal();if(await flushShared()){toast(t('预设已导入并共享'));renderInspector();}};}catch(e){toast(e.message);}};input.click();}
function parseModelPreset(data){
 const out={};const direct=data.params||data;if(direct&&typeof direct==='object')for(const k of Object.keys(defaults))if(Object.hasOwn(direct,k)&&typeof direct[k]===typeof defaults[k])out[k]=direct[k];
 const mapping={'llm.prediction.temperature':'temperature','llm.prediction.topPSampling':'top_p','llm.prediction.topKSampling':'top_k','llm.prediction.repeatPenalty':'repeat_penalty','llm.prediction.presencePenalty':'presence_penalty','llm.prediction.frequencyPenalty':'frequency_penalty','llm.prediction.maxPredictedTokens':'max_tokens','llm.prediction.seed':'seed','llm.prediction.stopStrings':'stop','llm.prediction.systemPrompt':'system','llm.load.contextLength':'context_length','llm.load.evalBatchSize':'eval_batch_size','llm.load.flashAttention':'flash_attention','llm.load.offloadKVCacheToGpu':'offload_kv_cache_to_gpu','llm.load.numExperts':'num_experts'};
 for(const obj of [data,data.operation,data.load,data.perChatPredictionConfig,data.globalPredictionConfig]){const fields=Array.isArray(obj)?obj:obj?.fields;if(!Array.isArray(fields))continue;for(const f of fields){const key=mapping[f.key];if(!key)continue;let value=f.value;if(value&&typeof value==='object'&&!Array.isArray(value)){if(value.checked===false||value.enabled===false)continue;value=value.value;}if(key==='stop'&&Array.isArray(value))value=value.join('\n');if(key==='max_tokens'&&value===-1)value=0;if(typeof value===typeof defaults[key])out[key]=value;}}
 if(typeof data.systemPrompt==='string')out.system=data.systemPrompt;
 for(const name of configurableParams)if(Object.hasOwn(out,name)&&!Object.hasOwn(out,'override_'+name))out['override_'+name]=name==='max_tokens'?out.max_tokens>0:true;
 return out;
}
let pollingWorkspace=false;
const canPullWorkspace=()=>!generations.size&&!state.preparing&&!state.connecting&&!persistence.dirty&&!state.draggingChatId&&!state.sidebarLoading&&state.page!=='connection'&&!$('#modal-root')?.textContent;
async function pullWorkspace(){
 if(pollingWorkspace||!canPullWorkspace())return;pollingWorkspace=true;
 const generation=persistence.generation,activeId=state.active,request=sidebarRequest;
 try{
  const record=await loadSidebar({...sidebarView(),since:persistence.revision});
  if(!record||!canPullWorkspace()||generation!==persistence.generation||state.active!==activeId||request!==sidebarRequest)return;
  const previous=current(),summary=record.data.chats.find(c=>c.id===activeId);let active=previous;
  if(previous._etag&&(!summary||summary._etag!==previous._etag)){
   try{active=await loadChat(activeId);}catch(error){if(!/不存在/.test(error.message))throw error;active=record.activeId?await loadChat(record.activeId):freshChat();}
  }
  if(!canPullWorkspace()||generation!==persistence.generation||state.active!==activeId||request!==sidebarRequest)return;
  const i=record.data.chats.findIndex(c=>c.id===active.id);if(i<0)record.data.chats.push(active);else record.data.chats[i]=active;
  record.data.active=active.id;
  Object.assign(record.data,{sidebar:{...state.sidebar},activeProject:state.activeProject,theme:state.theme,inspector:state.inspector,profile:record.data.profiles?.find(p=>p.id===state.profile.id)||state.profile});
  if(!persistence.acceptRemote(record))return;
  const changed=active!==previous;state.active=active.id;state.chats=record.data.chats;state.profiles=record.data.profiles||[];presets=record.data.presets||[];
  const profile=state.profiles.find(p=>p.id===state.profile.id),connectionChanged=profile&&profile._etag!==state.profile._etag;
  if(profile){state.profile={...profile};if(connectionChanged){delete temporaryKeys[profile.id];apiKey='';}}
  applySidebarRecord(record);
  if(changed){state.draft=$('#prompt')?.value??state.draft;state.params={...defaults,...active.params,system:sessionSystemPrompt};if(active.model)state.model=active.model;renderPage();await activateModelConfig();}
  if(connectionChanged&&state.profile.baseUrl)await discover(true);
 }catch{/* An unavailable poll must not overwrite local state or interrupt typing. */}
 finally{pollingWorkspace=false;}
}
setInterval(()=>{if(document.visibilityState==='hidden')return;resumeServerGenerations();pullWorkspace();pullShared();if(Date.now()-hostRefreshAt>15000&&!state.streaming)refreshHostConfig(true);},3000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){resumeServerGenerations();pullShared();}});
render();
resumeServerGenerations();
if(state.profile.baseUrl)setTimeout(()=>discover(true),100);
