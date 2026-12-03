import {readFile,mkdir,writeFile,rename,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';

const hash=value=>createHash('sha256').update(value).digest('hex');
const object=value=>value&&typeof value==='object'&&!Array.isArray(value);
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
export const emptyLoreSelection=()=>({enabled:false,scope:'auto',books:[],types:{background:true,scene:true,character:true},excluded:[],pinned:[],budget:12000});
export function validateLoreSelection(value){
 if(!object(value)||typeof value.enabled!=='boolean')throw fail('资料选择格式无效');
 const out=emptyLoreSelection();
 for(const key of ['books','excluded','pinned']){if(!Array.isArray(value[key])||value[key].length>10000||value[key].some(id=>typeof id!=='string'||!/^[a-f0-9]{24}$/.test(id)))throw fail('资料编号无效');out[key]=[...new Set(value[key])];}
 if(!object(value.types)||['background','scene','character'].some(k=>typeof value.types[k]!=='boolean'))throw fail('资料分类选择无效');
 if(value.scope!==undefined&&!['auto','manual'].includes(value.scope))throw fail('资料匹配范围无效');
 out.scope=value.scope||'auto';out.enabled=value.enabled;out.types={...value.types};out.budget=Math.min(24000,Math.max(1000,Number(value.budget)||12000));return out;
}
const omit=/^(?:\$schema|sources?|source_catalog|source_ids|basis_source_ids|provenance|metadata|catalogue|all_playable_heroes_matrix|incoming_mentions|evidence_legend|performer_.*|voice_cast_reference)$/;
function clean(value){if(Array.isArray(value))return value.map(clean);if(object(value))return Object.fromEntries(Object.entries(value).filter(([key])=>!omit.test(key)).map(([key,v])=>[key,clean(v)]));return value;}
function names(value){
 if(typeof value==='string')return [value];if(Array.isArray(value))return value.flatMap(names);if(!object(value))return [];
 return Object.entries(value).filter(([key])=>!/note|status|source|warning|caution|performer|translation|language|use$|context|age|gender|birthday|species|role|base_summary/.test(key)).flatMap(([,v])=>names(v));
}
function aliases(values){return [...new Set(values.flatMap(names).flatMap(s=>[s,s.replace(/[（(][^）)]*[）)]/g,'').trim(),...s.split(/[／/]/)]).map(s=>s.trim()).filter(s=>s.length>=2&&s.length<=90&&!/https?:|\n/.test(s)))];}
const display=value=>typeof value==='string'?value:value?.zh_cn||value?.zh||value?.name_zh||value?.name||value?.en||'';
const fileTitle=path=>path.split('/').at(-1).replace(/\.json$/i,'').replace(/^\d+_/,'').split('_')[0];
function charTitle(o,path){return o.identity?.chinese_display_name||o.identity?.display_name_zh||o.identity?.hero_name?.zh_cn||o.name||fileTitle(path);}
const sectionOrder=['identity','canon','canon_background','personality_and_motivation','portrayal','speech_and_dialogue','speech','knowledge_and_timeline','knowledge_and_memory','agent_runtime','offline_agent_guidance','offline_agent_instructions','relationships','appearance','movement_and_gestures','movement','wardrobe','wardrobe_and_cosmetics','world_context'];
export function normalizeLoreFiles(files){
 if(!Array.isArray(files)||files.length>2000)throw fail('每次最多导入 2,000 个 JSON 文件');
 const books=new Map();let ignored=0;
 for(const file of files){
  if(typeof file.path!=='string'||typeof file.content!=='string'||file.content.length>2000000)throw fail('资料文件格式或大小无效');
  const path=file.path.replaceAll('\\','/'),parts=path.split('/');if(parts.some(p=>!p||p==='.'||p==='..')||path.length>500)throw fail('资料文件路径无效');
  const base=parts.at(-1),inlineWorld=base==='_世界设定.json';
  if(!/\.json$/i.test(base)||(!inlineWorld&&/^_/.test(base))||/schema|校验|完整世界包|全部人物合集|当前世界状态|状态记录模板/i.test(base)){ignored++;continue;}
  let o;try{o=JSON.parse(file.content.replace(/^\uFEFF/,''));}catch{throw fail('JSON 无效：'+path);}
  if(!object(o)||inlineWorld&&(o.record_type!=='world'||!o.world_id)){ignored++;continue;}
  const category=parts.findIndex(p=>['人物信息','世界信息'].includes(p));
  const world=category>=0?parts[category+1]:parts.length>1?parts[0]:'我的资料';if(!world)throw fail('资料缺少名称');
  const bookId=hash('book:'+world).slice(0,24);if(!books.has(bookId))books.set(bookId,{id:bookId,name:world,entries:[],sources:[]});const book=books.get(bookId);
  book.sources.push({path,content:file.content});
  const add=(key,title,type,data,keys=[],always=false)=>{
   const content=JSON.stringify(clean(data));if(content==='{}'||!content)return;
   const id=hash(bookId+':'+key).slice(0,24),entry={id,bookId,bookName:world,title:String(title).slice(0,150),type,aliases:aliases([title,keys]),always,source:path,content,revision:hash(content).slice(0,16)};
   const old=book.entries.findIndex(e=>e.id===id);if(old>=0){const previous=book.entries[old];entry.aliases=[...new Set([...previous.aliases,...entry.aliases])];book.entries[old]=entry.content.length>=previous.content.length?entry:{...previous,aliases:entry.aliases};}else book.entries.push(entry);
  };
  if(o.character_id||o.identity){
   const data={};for(const k of sectionOrder)if(o[k]!==undefined)data[k]=o[k];if(!Object.keys(data).length)Object.assign(data,o);
   add('character:'+(o.character_id||path),charTitle(o,path),'character',data,names(o.identity||o.name));continue;
  }
  if(o.scene_id){add('scene:'+o.scene_id,display(o.name)||fileTitle(path),'scene',o,names(o.name));continue;}
  if(inlineWorld){
   add('world:'+o.world_id,'世界入口','background',{title:o.title,baseline:o.baseline,uncertainties:o.uncertainties},[],true);
   if(o.necessary_history)add('world:history','历史时间线','background',o.necessary_history);
   if(o.daily_rhythm)add('world:daily','世界常识与日常','background',o.daily_rhythm);
  }
  // World collections contain independently selectable scenes, factions or NPC groups.
  const body=o.content||o;let split=false;
  if(Array.isArray(body)){
   for(const row of body){if(!object(row))continue;const title=display(row.name)||row.name_zh||row.title||row.id;if(!title)continue;const type=/主要场景/.test(base)?'scene':'background';add(type+':'+(row.id||title),title,type,row,[row.aliases,row.names]);split=true;}
  }
  for(const [key,collection] of Object.entries(body)){
   if(!/^(scenes|locations|factions|organizations|npc_groups|groups|regions|background_entities)$/.test(key))continue;
   const rows=Array.isArray(collection)?collection:object(collection)?Object.entries(collection).map(([id,v])=>object(v)?{id,...v}:null).filter(Boolean):[];
   for(const row of rows){if(!object(row))continue;const title=display(row.name)||display(row.names)||row.name_zh||row.zh||row.title||row.id;if(!title)continue;
    const type=/scenes|locations/.test(key)?'scene':'background';
    const id=row.id||row.scene_id||row.region_id||row.group_id||row.entity_id||title;
    add(type+':'+id,title,type,row,[row.aliases,row.names,row.name,row.en]);split=true;
   }
  }
  if(!split){const title=fileTitle(path),keys=[];const scan=v=>{if(!v||typeof v!=='object')return;for(const [k,x] of Object.entries(v)){if(/^(name|name_zh|term|aliases|search_aliases)$/.test(k))keys.push(...names(x));else if(typeof x==='object'&&!omit.test(k))scan(x);}};scan(body);
   add(path,title,'background',body,keys,/^0[01]_/.test(base));}
 }
 return {books:[...books.values()],ignored};
}
const tokenWeight=char=>/[\u2e80-\u9fff\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af]/u.test(char)||char.codePointAt(0)>0xffff?1:.25;
export const estimateLoreTokens=text=>{let units=0;for(const char of text)units+=tokenWeight(char);return Math.ceil(units);};
function clip(text,budget){let units=0,result='';for(const char of text){units+=tokenWeight(char);if(units>budget)break;result+=char;}return result;}

// These fields describe how authors, importers, or simulators should operate.
// Filter at request time to keep imported source files and their IDs intact.
const referenceGuidance=new Set([
 'simulation_preferences','agent_runtime','offline_agent_guidance','offline_agent_instructions',
 'system_prompt','systemPrompt','main_prompt','post_history_instructions','instructions','guidance',
 'authority','design_intent','offline_reading','file_guide','completeness','loading_options',
 'load_one_file','load_selectively','default_style','philosophy','start_with','preferred_start',
 'start_without_interrogating_user','world_is_not_a_checklist','ending_policy','history_does_not_repeat',
 'reference_not_destiny','role_and_phase_handling','use_rule','use_note','extension_rule',
 'spawn_rule','use','usage','layout_rule','local_presence_rule','flexibility','do_not_auto_reset',
 'automatic_trigger','automatic_future_events','required_outcome','activation','adaptation',
 'simulation_rules','reading_contract','entry_rules','default_use_mode','resolution','trigger'
]);
function withoutReferenceGuidance(value){
 if(Array.isArray(value))return value.map(withoutReferenceGuidance);
 if(!object(value))return value;
 return Object.fromEntries(Object.entries(value)
  .filter(([key])=>!referenceGuidance.has(key))
  .map(([key,child])=>[key,withoutReferenceGuidance(child)]));
}
function referenceContent(entry){
 const data=JSON.parse(entry.content);
 if(!object(data))return entry.content;
 if(entry.type==='background'&&data.authority&&data.scene_building&&data.flexibility_examples)return '';
 if(entry.type==='background'&&Array.isArray(data.systems)&&data.world_brief){
  return JSON.stringify(data.systems.map(({domain,baseline,do_not_assume})=>({domain,baseline,do_not_assume})));
 }
 if(entry.type==='background'&&Array.isArray(data.events)&&data.dating_rule){
  return JSON.stringify({dating_rule:data.dating_rule,events:data.events.map(({relative_phase,summary,status,uncertainty})=>({relative_phase,summary,status,uncertainty}))});
 }
 if(entry.type==='background'&&Array.isArray(data.known_axes)){
  return JSON.stringify({as_of:data.as_of,factual_scope:data.factual_scope,known_axes:data.known_axes});
 }
 if(entry.always&&data.world_brief&&data.file_guide){
  const {setting,people,geography,time,daily_life,technology,knowledge}=data.world_brief;
  return JSON.stringify({world_brief:{setting,people,geography,time,daily_life,technology,knowledge},available_regions:data.available_regions});
 }
 if(entry.type==='character'){
  const {agent_runtime}=data;
  const facts=withoutReferenceGuidance(data);
  if(agent_runtime?.knowledge_boundaries)facts.agent_runtime={knowledge_boundaries:agent_runtime.knowledge_boundaries};
  // Put current facts first so the budget preserves usable details instead of
  // spending the identity section on alternate names and localization notes.
  if(data.identity?.hero_name){
   const {hero_name,real_name,base_summary,age,national_or_cultural_context}=data.identity;
   facts.identity={hero_name,real_name:real_name?.zh_rendering||real_name?.source_form,base_summary,age:age?.value,national_or_cultural_context};
  }
  if(data.canon){
   const {one_sentence,current_state,ability_summary,history,...other}=data.canon;
   facts.canon={one_sentence,current_state,ability_summary,history,...other};
  }
  return JSON.stringify(facts);
 }
 if(entry.type==='scene'){
  // Scene cards in the current library duplicate the world introduction.
  const {world_brief,...scene}=data;
  return JSON.stringify(withoutReferenceGuidance(scene));
 }
 return JSON.stringify(withoutReferenceGuidance(data));
}
function excerpt(entry,budget){
 if(entry.type!=='character')return clip(entry.content,budget);
 // Long biographies must not crowd out the actual RP guidance and speech style.
 const o=JSON.parse(entry.content),groups=[['身份',13,['identity']],['性格与动机',22,['personality_and_motivation','portrayal']],['说话方式',20,['speech_and_dialogue','speech']],['历史',14,['canon']],['知情与演绎边界',10,['knowledge_and_timeline','agent_runtime','offline_agent_guidance','offline_agent_instructions']],['关系',8,['relationships']],['外观',6,['appearance']],['动作',3,['movement_and_gestures','movement']],['服装',2,['wardrobe','wardrobe_and_cosmetics']],['世界背景',2,['world_context']]].map(([name,weight,keys])=>({name,weight,data:Object.fromEntries(keys.filter(k=>o[k]!==undefined).map(k=>[k,o[k]]))})).filter(g=>Object.keys(g.data).length);
 if(!groups.length)return clip(entry.content,budget);
 const weight=groups.reduce((n,g)=>n+g.weight,0);return groups.map(g=>g.name+'：'+clip(JSON.stringify(g.data),Math.max(0,Math.floor(budget*g.weight/weight)-estimateLoreTokens(g.name)-8))+'\n').join('');
}
function chooseWardrobe(data,seed,userText){
 const clothing=data.appearance?.wardrobe;
 const cosmetics=data.wardrobe_and_cosmetics;
 const wardrobe=data.wardrobe;
 const items=value=>Array.isArray(value)?value:[];
 const describe=item=>{
  if(typeof item==='string')return item.trim();
  if(!object(item)||typeof item.description!=='string'||!item.description.trim())return '';
  return [item.name,item.description].filter(value=>typeof value==='string'&&value.trim()).join(' · ');
 };
 const special=[...items(cosmetics?.special_states),...items(wardrobe?.special_forms)];
 for(const form of special){
  const description=describe(form);
  if(description&&[form.name,form.requires].some(value=>typeof value==='string'&&value.trim().length>=2&&userText.includes(normalizeText(value.trim())))){
   return ['特殊形态',description];
  }
 }
 const assembled=items(cosmetics?.default_outfit?.items).map(describe).filter(Boolean).join('；');
 const ordinary=[clothing?.primary,...items(clothing?.alternatives),assembled,...items(cosmetics?.representative_variants),...items(wardrobe?.primary_and_alternatives),...items(wardrobe?.options)];
 const pool=[...new Set(ordinary.map(describe).filter(Boolean))];
 if(pool.length&&wardrobe?.applicable!==false){
  return ['服装',pool[parseInt(hash(seed).slice(0,8),16)%pool.length]];
 }
 if(typeof wardrobe?.natural_form==='string'&&wardrobe.natural_form.trim())return ['自然形态',wardrobe.natural_form.trim()];
 if(special.length||pool.length)return [];
 return null;
}
function heroFacts(data,budget,wardrobe){
 const identity=data.identity;
 if(!identity?.hero_name&&!identity?.display_name_zh)return null;
 const canon=data.canon||{};
 const speech=data.speech_and_dialogue||{};
 const items=value=>Array.isArray(value)?value:[];
 const lines=[];
 let remaining=budget;
 const add=(label,value)=>{
  if(typeof value==='number')value=String(value);
  if(typeof value!=='string'||!value.trim())return;
  const line=`${label}：${value.trim()}`;
  const cost=estimateLoreTokens(line+'\n');
  if(cost>remaining)return;
  lines.push(line);
  remaining-=cost;
 };
 add('当前身份与处境',canon.current_state?.text||canon.current_state||identity.current_life_status);
 add('人物定位',canon.one_sentence||data.canon_background?.summary);
 add('常用姓名',identity.real_name_zh_transliteration||identity.real_name);
 add('出身与活动范围',identity.base_summary||identity.homeworld_published);
 add('年龄',identity.age??identity.age_published);
 if(wardrobe?.length)add(...wardrobe);
 add('说话方式',speech.syntax_and_rhetoric);
 for(const line of items(data.speech?.cadence_and_register))add('说话方式',line);
 for(const trait of items(data.personality_and_motivation?.core_traits||data.portrayal?.traits))add('性格',trait);
 for(const ability of items(canon.ability_summary?.items))add('能力',ability);
 for(const ability of items(data.movement?.current_signature_tools))add('能力与装备',ability);
 for(const relation of items(data.relationships?.direct)){
  if(relation?.target_name&&relation.type)add('关系',`${relation.target_name}（${relation.type}）${relation.known_history||''}`);
 }
 for(const fact of items(data.agent_runtime?.knowledge_boundaries?.does_not_automatically_know))add('未必知情',fact);
 for(const item of items(data.appearance?.body_face_hair))add('外观',item);
 for(const item of items(data.movement_and_gestures?.signature_actions?.items))add('常用动作',item);
 return lines.join('\n');
}

const referenceLabels={
 name:'名称',title:'名称',description:'描述',summary:'概述',text:'内容',region_id:'区域',
 classification:'地区与类型',region_label:'地区',kind_label:'类型',canon_context:'原作背景',
 world_brief:'世界概况',setting:'世界背景',quick_world_image:'背景概况',quick_image:'背景概况',
 default_world_state:'默认时代',daily_life:'日常生活',geography:'地理',time:'时代',technology:'科技',
 status:'资料性质',scene_material_status:'素材性质',detail_status:'素材性质',relative_phase:'时代',
 status_at_snapshot:'当前状态',canon_summary:'已知背景',canon_anchor:'原作依据',anchor:'原作依据',
 as_of:'资料时间',factual_scope:'事实范围',known_axes:'已知局势',axis:'局势主题',known:'已知',open:'未确定',
 events:'历史事件',uncertainty:'不确定之处',dating_rule:'时间线说明',
 domain:'主题',baseline:'基本情况',do_not_assume:'资料边界',
 space_palette:'空间结构',zones:'可用空间',outside_frame:'周边环境',
 daily_activity_palette:'日常活动素材',ordinary_activity_options:'日常活动素材',
 atmosphere_options:'氛围素材',sensory_detail_options:'感官素材',scene_state:'可变场景细节',
 defaults_are_not_facts:'素材适用范围',changeable_details:'可变细节',known_limits:'资料边界',
 optional_tensions:'可选冲突素材',arrival_paths:'可选进入方式',npc_groups:'常见人群',
 possible_roles:'可能身份',everyday_goals:'日常目标',factions_in_context:'相关势力',
 common_interests:'主要利益',connections:'关联',items:''
};
const referenceIdentifiers=new Set([
 'id','scene_id','region','kind','title','file','translation_note','layout_rule',
 'counts','character_index_relative','existing_character_library_relative',
 'canon_organization_or_species_source_ids','possible_npc_group_ids','optional_familiar_character_ids',
 'scene_ids','npc_group_ids','suggested_scene_ids'
]);

function worldFacts(data,budget){
 const facts=[];
 function collect(value,label=''){
  if(Array.isArray(value)){
   for(const item of value)collect(item,label);
  }else if(object(value)){
   for(const [key,item] of Object.entries(value)){
    if(referenceIdentifiers.has(key))continue;
    const field=referenceLabels[key]??key.replaceAll('_',' ');
    collect(item,[label,field].filter(Boolean).join(' · '));
   }
  }else if((typeof value==='string'&&value.trim())||typeof value==='number'){
   facts.push(label?`${label}：${value}`:String(value));
  }
 }
 collect(data);
 const lines=[];
 let remaining=budget;
 for(const line of facts){
  const cost=estimateLoreTokens(line+'\n');
  if(cost>remaining)continue;
  lines.push(line);
  remaining-=cost;
 }
 if(lines.length!==facts.length&&remaining>=estimateLoreTokens('［资料节选］'))lines.push('［资料节选］');
 return lines.length&&lines[0]!=='［资料节选］'?lines.join('\n'):'';
}
function matchAlias(text,entry){return entry.aliases.flatMap(alias=>{const given=alias.match(/^([\u3400-\u9fff]{2,4})[·・]/)?.[1];const head=alias.split(/[：:]/)[0].trim();return [alias,...(given?[given]:[]),...(head!==alias&&head.length>=2?[head]:[])];}).find(alias=>{const value=alias.normalize('NFKC').toLowerCase();let offset=text.indexOf(value);while(offset>=0){if(!/^[\x00-\x7f]+$/.test(value)||(!/[\p{Script=Latin}\p{N}_]/u.test(text[offset-1]||'')&&!/[\p{Script=Latin}\p{N}_]/u.test(text[offset+value.length]||'')))return true;offset=text.indexOf(value,offset+1);}return false;});}
function libraryAliases(book){
 if(book.aliases)return book.aliases;
 const shorthand=book.name.match(/^([a-z][a-z0-9 .-]{2,})(?=[\u3400-\u9fff])/i)?.[1].trim();
 const values=[book.name,shorthand];for(const source of book.sources||[]){let data;try{data=JSON.parse(source.content.replace(/^\uFEFF/,''));}catch{continue;}values.push(data.franchise,data.metadata?.franchise,data.world_context?.series,data.work);}
 // Extract literal franchise names once, never ask a model or scan source prose per turn.
 book.aliases=aliases(values.filter(Boolean)).flatMap(name=>[name,...name.split(/\s+[\/／]\s+|\s*\/\s*/)]).filter(name=>name.length>=2&&name.length<=90);return book.aliases;
}
const messageText=message=>typeof message?.content==='string'?message.content:(message?.content||[]).filter(part=>part.type==='text').map(part=>part.text).join('\n');
const normalizeText=text=>text.normalize('NFKC').toLowerCase();
function foundationTopic(entry){
 if(entry.type!=='background')return '';
 const source=entry.title+' '+entry.source.split('/').at(-1);
 if(/世界常识与日常|日常生活与环境/.test(source))return '日常与社会';
 if(/历史时间线|历史与可选阶段/.test(source))return '历史与时代';
 if(/当前局势/.test(source))return '当前局势';
 if(/势力与机构|机构与社会网络/.test(source))return '势力与机构';
 return '';
}

function worldIndex(book,remainingCards,scenes,budget){
 if(!remainingCards.length&&!scenes.length)return null;
 const lines=[];
 const title='角色与地点速览';
 const header=`\n[${book.name} / ${title}]`;
 let tokens=estimateLoreTokens(header);
 const append=line=>{
  const cost=estimateLoreTokens('\n'+line);
  if(tokens+cost>budget)return false;
  lines.push(line);tokens+=cost;return true;
 };
 const nameCost=remainingCards.reduce((total,entry)=>total+estimateLoreTokens('\n人物：'+entry.title),0);
 const placeCost=scenes.reduce((total,entry)=>total+estimateLoreTokens('\n地点例子：'+entry.title),0);
 const summaryBudget=Math.max(0,Math.min(42,Math.floor((budget-tokens-nameCost-placeCost)/Math.max(1,remainingCards.length))-2));
 for(const entry of remainingCards){
  const card=JSON.parse(entry.content);
  const summary=card.canon?.one_sentence||card.identity?.base_summary||'';
  if(!append(`人物：${entry.title}${typeof summary==='string'&&summary&&summaryBudget>0?' · '+clip(summary,summaryBudget):''}`)){
   if(!append(`人物：${entry.title}`))break;
  }
 }
 for(const entry of scenes){
  if(!append(`地点例子：${entry.title}`))break;
 }
 if(!lines.length)return null;
 const excerpt=header+'\n'+lines.join('\n');
 return {id:hash(book.id+':world-index').slice(0,24),bookId:book.id,bookName:book.name,title,type:remainingCards.length?'character':'scene',reason:'从资料库生成',tokens:estimateLoreTokens(excerpt),excerpt,partial:lines.length<remainingCards.length+scenes.length};
}

function castRequest(text){
 const random=/随机[^。！？\n]{0,32}(?:挑|选|抽|角色|人物|候选|[个名位])|重抽|再抽|换[一这]批|\b(?:random(?:ly)?[^.!?\n]{0,35}(?:pick|choose|character)|reroll)\b/iu.test(text);
 const options=/(?:给我|推荐|列出|提供|想要)[^。！？\n]{0,28}(?:候选|(?:角色|人物)[^。！？\n]{0,12}选项|(?:几|[一二两三四五六七八九十\d]+)\s*(?:个|位|名)[^。！？\n]{0,12}(?:角色|人物))|(?:可选|候选)(?:角色|人物)|\b(?:character options|candidate characters)\b/iu.test(text)||
  /扮演|角色|人物/.test(text)&&/(?:给我|提供)[^。！？\n]{0,20}选项/.test(text);
 if(!random&&!options)return null;
 const count=text.match(/(?:随机|重抽|再抽|给我|推荐|列出|提供|挑|选|抽)[^。！？\n\d一二两三四五六七八九十]{0,16}(\d+|[一二两三四五六七八九十]{1,3})\s*(?:个|名|位|characters?)/iu)?.[1];
 const numerals={一:1,二:2,两:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9};
 if(!count)return 3;
 if(/^\d+$/.test(count))return Math.max(1,Number(count));
 if(!count.includes('十'))return numerals[count]||3;
 const [tens,units]=count.split('十');return (numerals[tens]||1)*10+(numerals[units]||0);
}

export function resolveLore(books,selection,messages=[],worldMessages=messages){
 const drawId=typeof selection?.drawId==='string'&&/^[\w-]{1,100}$/.test(selection.drawId)?selection.drawId:randomUUID();
 const wardrobeSeed=typeof selection?.wardrobeSeed==='string'&&/^[\w-]{1,100}$/.test(selection.wardrobeSeed)?selection.wardrobeSeed:drawId;
 selection=validateLoreSelection(selection);const usage={enabled:selection.enabled,scope:selection.scope,books:[],entries:[],skipped:[],tokens:0,budget:selection.budget};
 if(!selection.enabled)return {usage,text:'',candidates:[]};
 const chosen=new Set(selection.books),excluded=new Set(selection.excluded),pinned=new Set(selection.pinned);
 const latestUser=normalizeText(messageText(messages.findLast(message=>message.role==='user')));
 const requestedDraw=selection.types.character?castRequest(latestUser):null;
 const wantsWorld=/世界观|世界设定|世界背景|\b(?:world overview|world setting)\b/i.test(latestUser);
 const asksBackground=/背景|\b(?:setting|background)\b/i.test(latestUser);
 const wantsHistory=/历史时间线|世界历史|背景历史|\b(?:world history|timeline)\b/i.test(latestUser);
 const wantsFactions=/阵营|势力|组织|\bfactions?\b/i.test(latestUser);
 const wantsDaily=/日常生活|社会常识|\b(?:daily life|society)\b/i.test(latestUser);
 const wantsCurrent=/当前局势|现状|\b(?:current situation|current state)\b/i.test(latestUser);
 const candidates=[];
 let searchable=books.filter(book=>selection.scope==='auto'||chosen.has(book.id));
 const namedWorlds=new Map();
 if(selection.scope==='auto'){
  // Keep the last world the user named as the story anchor, even after the
  // original request leaves the recent window used for entry matching.
  for(let i=worldMessages.length-1;i>=0&&!namedWorlds.size;i--){
   if(worldMessages[i]?.role!=='user')continue;
   const userText=normalizeText(messageText(worldMessages[i]));
   for(const book of searchable){
    const hit=matchAlias(userText,{aliases:libraryAliases(book)});
    if(hit)namedWorlds.set(book.id,hit);
   }
  }
  if(namedWorlds.size)searchable=searchable.filter(book=>namedWorlds.has(book.id));
 }
 const scans=searchable.map(book=>{
  const worldHit=namedWorlds.get(book.id)||matchAlias(latestUser,{aliases:libraryAliases(book)});
  const hits=new Map(book.entries.map(entry=>{
   const hit=matchAlias(latestUser,entry);
   // A franchise name alone does not request a faction with the same name.
   const isWorldName=entry.type==='background'&&worldHit&&hit&&normalizeText(hit)===normalizeText(worldHit);
   return [entry.id,isWorldName&&!wantsFactions?undefined:hit];
  }));
  return {book,worldHit,hits};
 });
 // Generic background labels shared by worlds cannot by themselves select every library.
 const backgroundMatches=new Map();for(const {book,hits} of scans)for(const entry of book.entries){const hit=hits.get(entry.id);if(entry.type==='background'&&!entry.always&&hit&&hit.length>=2&&!['世界','背景','场景','角色','人物','设定','日常','历史'].includes(hit)&&!excluded.has(entry.id)&&selection.types.background){const key=hit.normalize('NFKC').toLowerCase();if(!backgroundMatches.has(key))backgroundMatches.set(key,new Set());backgroundMatches.get(key).add(book.id);}}
 for(const {book,worldHit,hits} of scans){
  const signal=book.entries.find(entry=>!excluded.has(entry.id)&&selection.types[entry.type]&&(pinned.has(entry.id)||hits.get(entry.id)&&(entry.type!=='background'||!entry.always&&backgroundMatches.get(hits.get(entry.id).normalize('NFKC').toLowerCase())?.size===1)));
  if(selection.scope==='auto'&&!worldHit&&!signal)continue;
  usage.books.push({id:book.id,name:book.name,reason:selection.scope==='manual'?'手动限定':worldHit?'命中世界名：'+worldHit:selection.pinned.includes(signal.id)?'固定资料：'+signal.title:'命中资料：'+signal.title});
  const specificTarget=book.entries.some(entry=>!entry.always&&hits.get(entry.id));
  const wantsOverview=wantsWorld||(asksBackground&&!specificTarget);
  for(const entry of book.entries){
   const hit=hits.get(entry.id);
   const overview=wantsOverview&&entry.type==='background'&&entry.title==='世界入口';
   if(!overview&&!hit&&!pinned.has(entry.id))continue;
   const reason=pinned.has(entry.id)?'手动固定':hit?'命中称呼：'+hit:'世界背景节选';
   candidates.push({...entry,overview,reason,allowed:!excluded.has(entry.id)&&selection.types[entry.type]});
  }
 }
 const book=usage.books.length===1?scans.find(scan=>scan.book.id===usage.books[0].id).book:null;
 const enabledEntries=book?.entries.filter(entry=>selection.types[entry.type]&&!excluded.has(entry.id))||[];
 if(book){
  const foundationCounts=new Map();
  const requestedTopics={'历史与时代':wantsHistory,'势力与机构':wantsFactions,'日常与社会':wantsDaily,'当前局势':wantsCurrent};
  for(const entry of enabledEntries){
   const topic=foundationTopic(entry);
   if(!requestedTopics[topic]||candidates.some(candidate=>candidate.id===entry.id))continue;
   const count=foundationCounts.get(topic)||0;
   if(count>=(topic==='势力与机构'?2:1))continue;
   foundationCounts.set(topic,count+1);
   candidates.push({...entry,allowed:true,reason:'命中主题：'+topic});
  }
 }
 const roster=enabledEntries.filter(entry=>entry.type==='character');
 if(requestedDraw){
  const eligible=roster.filter(entry=>!candidates.some(candidate=>candidate.id===entry.id));
  const maximumByBudget=Math.max(1,Math.floor(selection.budget*.35/160));
  const drawCount=Math.min(requestedDraw,eligible.length,maximumByBudget);
  const draw=eligible.map(entry=>({entry,rank:hash(`${drawId}:${entry.id}`)})).sort((a,b)=>a.rank.localeCompare(b.rank)).slice(0,drawCount);
  for(const [drawOrder,{entry}] of draw.entries())candidates.push({...entry,allowed:true,reason:'资料库角色候选',roster:true,drawOrder});
 }
 candidates.sort((a,b)=>Number(pinned.has(b.id))-Number(pinned.has(a.id))||Number(b.type==='character')-Number(a.type==='character')||Number(b.always)-Number(a.always)||(a.drawOrder??-1)-(b.drawOrder??-1)||a.id.localeCompare(b.id));
 const wantsRoster=/(?:角色|人物)(?:总览|名册|名单|列表|目录)|(?:有哪些|所有|全部)[^。\n]{0,12}(?:角色|人物)|\b(?:character list|roster)\b/i.test(latestUser);
 const wantsSceneIndex=/(?:场景|地点)(?:总览|名单|列表|目录)|(?:有哪些|所有|全部)[^。\n]{0,12}(?:场景|地点)|\b(?:scene list|location list)\b/i.test(latestUser);
 const absentCards=wantsRoster?roster.filter(entry=>!candidates.some(candidate=>candidate.id===entry.id&&candidate.allowed)):[];
 const sceneExamples=wantsSceneIndex?enabledEntries.filter(entry=>entry.type==='scene'):[];
 const index=book?worldIndex(book,absentCards,sceneExamples,Math.min(900,Math.floor(selection.budget/6))):null;
 const blocks=[];
 let remaining=selection.budget-(index?.tokens||0);
 const numberDrawn=candidates.filter(entry=>entry.roster).length;
 const rosterLimit=Math.floor(selection.budget*.35/Math.max(3,numberDrawn));
 for(const entry of candidates){
  const meta={id:entry.id,bookId:entry.bookId,bookName:entry.bookName,title:entry.title,type:entry.type,source:entry.source,revision:entry.revision,reason:entry.reason};
  if(!entry.allowed){usage.skipped.push({...meta,reason:'已关闭读取'});continue;}
  if(remaining<160){usage.skipped.push({...meta,reason:'资料预算不足'});continue;}
  const head='\n['+entry.bookName+' / '+entry.title+']\n';
  const cap=Math.min(remaining,entry.roster?Math.min(320,rosterLimit):entry.overview?420:entry.type==='character'?3200:entry.type==='scene'?2200:1800);
  let reference=referenceContent(entry);
  if(!reference){usage.skipped.push({...meta,reason:'仅含模拟指令'});continue;}
  const excerptBudget=cap-estimateLoreTokens(head)-20;
  const data=JSON.parse(reference);
  const wardrobe=entry.type==='character'?chooseWardrobe(data,`${wardrobeSeed}:${entry.id}`,latestUser):null;
  const facts=entry.type==='character'?heroFacts(data,excerptBudget,wardrobe):worldFacts(data,excerptBudget);
  if(entry.type!=='character'&&!facts){usage.skipped.push({...meta,reason:'没有可发送的资料节选'});continue;}
  let clothes='';
  if(!facts&&wardrobe){
   delete data.wardrobe;
   delete data.wardrobe_and_cosmetics;
   if(object(data.appearance))delete data.appearance.wardrobe;
   if(object(data.knowledge_and_memory?.current_state))delete data.knowledge_and_memory.current_state.outfit;
   reference=JSON.stringify(data);
   if(wardrobe.length)clothes=clip(`${wardrobe[0]}：${wardrobe[1]}`,Math.floor(excerptBudget*.65))+'\n';
  }
  const full=head+clothes+reference;
  const content=facts?head+facts:estimateLoreTokens(full)<=cap?full:head+clothes+excerpt({...entry,content:reference},excerptBudget-estimateLoreTokens(clothes))+'\n[资料节选结束]';
  const tokens=estimateLoreTokens(content);remaining-=tokens;blocks.push(content);usage.entries.push({...meta,tokens,excerpt:content,partial:content!==head+entry.content});usage.tokens+=tokens;
 }
 if(index){blocks.push(index.excerpt);usage.entries.push(index);usage.tokens+=index.tokens;}
 const text=blocks.join('\n');
 return {usage,text,candidates:candidates.map(({content,...entry})=>entry)};
}
export function injectLoreMessages(messages,text=''){
 const systems=messages.filter(message=>message.role==='system');
 let result=[...messages];
 // Older imported histories may contain extra system turns. Keep the trusted
 // instructions in one leading turn for templates that enforce this layout.
 if(systems.length>1||(systems.length===1&&messages[0]!==systems[0])){
  const parts=systems.flatMap(message=>typeof message.content==='string'?[{type:'text',text:message.content}]:message.content||[]);
  const content=parts.every(part=>part.type==='text')?parts.map(part=>part.text).join('\n\n'):parts;
  result=[{...systems[0],content},...messages.filter(message=>message.role!=='system')];
 }
 if(!text)return result;
 const userIndex=result.findLastIndex(message=>message.role==='user');
 if(userIndex<0)return result;
 const current=result[userIndex];
 const reference=`\n\n<reference>\n${text.trim()}\n</reference>`;
 const content=typeof current.content==='string'?current.content+reference:[...(current.content||[]),{type:'text',text:reference}];
 result[userIndex]={...current,content};
 return result;
}
export function createLoreStore(directory){
 let queue=Promise.resolve(),cache=null;const enqueue=fn=>{const task=queue.then(fn);queue=task.catch(()=>{});return task;};
 const atomic=async(path,data)=>{await mkdir(directory,{recursive:true,mode:0o700});const temp=path+'.'+randomUUID()+'.tmp';await writeFile(temp,JSON.stringify(data),{mode:0o600});await rename(temp,path);};
 const load=async()=>{if(cache)return cache;let files=[];try{files=await readdir(directory);}catch(e){if(e.code!=='ENOENT')throw e;}cache=[];for(const name of files)if(/^[a-f0-9]{24}\.json$/.test(name))cache.push(JSON.parse(await readFile(join(directory,name),'utf8')));return cache;};
 const selection=async()=>{try{return validateLoreSelection(JSON.parse(await readFile(join(directory,'selection.json'),'utf8')));}catch(e){if(e.code==='ENOENT')return emptyLoreSelection();throw e;}};
 return {
  async catalog(){const books=await load();return {books:books.map(({entries,...book})=>({id:book.id,name:book.name,entries:entries.map(({content,...entry})=>entry)})),selection:await selection()};},
  select:value=>enqueue(async()=>{const selected=validateLoreSelection(value);await atomic(join(directory,'selection.json'),selected);return selected;}),
  import:files=>enqueue(async()=>{const normalized=normalizeLoreFiles(files);if(!normalized.books.length)throw fail('没有可导入的资料 JSON');const books=await load();for(const book of normalized.books){const old=books.find(b=>b.id===book.id);const merged={...book,entries:[...(old?.entries||[]).filter(e=>!book.entries.some(n=>n.id===e.id)),...book.entries],sources:[...(old?.sources||[]).filter(e=>!book.sources.some(n=>n.path===e.path)),...book.sources]};await atomic(join(directory,book.id+'.json'),merged);const i=books.findIndex(b=>b.id===book.id);if(i<0)books.push(merged);else books[i]=merged;}return {imported:normalized.books.map(b=>({id:b.id,name:b.name,entries:b.entries.length})),ignored:normalized.ignored};}),
  async preview(value,messages,worldMessages){return resolveLore(await load(),value,messages,worldMessages);},
  async prepare(payload,value,worldMessages){
   const hasUserTurn=payload.messages.some(message=>message.role==='user');
   const result=resolveLore(await load(),value,payload.messages,worldMessages);
   return {
    payload:{...payload,messages:injectLoreMessages(payload.messages,result.text)},
    usage:hasUserTurn?result.usage:{...result.usage,entries:[],tokens:0}
   };
  }
 };
}
