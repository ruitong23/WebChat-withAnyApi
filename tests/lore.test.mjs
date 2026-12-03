import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,mkdtemp,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {normalizeLoreFiles,resolveLore,emptyLoreSelection,createLoreStore,estimateLoreTokens,injectLoreMessages} from '../src/lore-store.mjs';
import {createGenerationRunner} from '../src/generation-runner.mjs';
import {createWorkspaceStore} from '../src/workspace-store.mjs';
const root=fileURLToPath(new URL('../work/lore-unit/',import.meta.url));await mkdir(root,{recursive:true});
const file=(path,value)=>({path,content:JSON.stringify(value)});
const files=[file('设定/人物信息/World/人物.json',{character_id:'hero',identity:{chinese_display_name:'角色甲',english_display_name:'Hero A',search_aliases:['小甲','甲同学'],aliases:[{name:'守门人（称号）',note:'not an alias'}]},canon:{facts:['角色甲住在港口']},speech:{style:'简短直接'},source_catalog:[{url:'https://not-needed.example'}]}),file('设定/世界信息/World/00_世界入口.json',{world_brief:{setting:'测试世界'}}),file('设定/世界信息/World/01_主要场景库.json',{content:{scenes:[{id:'dock',name:'旧港口',aliases:['老码头'],description:'石头铺成的港口'},{id:'room',name:'书房',description:'一个书架'}]}}),file('设定/世界信息/Other/00_世界入口.json',{world_brief:{setting:'另一个世界'}}),file('设定/人物信息/World/_全部人物合集.json',{character_id:'duplicated'}),file('设定/世界信息/World/_校验报告.json',{result:'ok'})];
function fixture(){const normalized=normalizeLoreFiles(files),book=normalized.books.find(b=>b.name==='World'),selection={...emptyLoreSelection(),enabled:true,scope:'manual',books:[book.id]};return {...normalized,book,selection};}
test('reference injection produces one leading system for strict Jinja templates while preserving all other messages',()=>{
 const messages=[{role:'system',content:'原始写作要求'},{role:'user',content:'第一幕'},{role:'assistant',content:'正文',tool_calls:[{id:'tool',function:{name:'lookup',arguments:'{}'}}],vertex_parts:[{offset:0,part:{thoughtSignature:'signature'}}]},{role:'system',content:[{type:'text',text:'后续补充要求'}]},{role:'tool',tool_call_id:'tool',content:'结果'},{role:'user',content:'下一幕'}],before=structuredClone(messages);
 const result=injectLoreMessages(messages,'角色和世界资料');
 assert.deepEqual(result.filter(m=>m.role==='system').map(m=>result.indexOf(m)),[0]);
 assert.equal(result[0].content,'原始写作要求\n\n后续补充要求');
 assert.deepEqual(result.slice(1,-1),messages.filter(m=>m.role!=='system').slice(0,-1));
 assert.equal(result.at(-1).content,'下一幕\n\n<reference>\n角色和世界资料\n</reference>');
 assert(!result.at(-1).content.includes('系统提示词'));
 assert(!result.at(-1).content.includes('选角阶段'));
 assert.deepEqual(messages,before);
 assert.equal(injectLoreMessages([{role:'user',content:'开始'}],'参考资料')[0].role,'user');
 const image={type:'image_url',image_url:{url:'data:image/png;base64,fixture'}};
 const multi=injectLoreMessages([{role:'system',content:'Prompt'},{role:'user',content:[{type:'text',text:'看这张图'},image]}],'参考资料');
 assert.equal(multi[0].content,'Prompt');assert.deepEqual(multi[1].content.slice(0,-1),[{type:'text',text:'看这张图'},image]);
 assert.equal(injectLoreMessages(messages)[0].content,'原始写作要求\n\n后续补充要求');assert.deepEqual(injectLoreMessages([{role:'user',content:'开始'}]),[{role:'user',content:'开始'}]);
});
test('folder import separates worlds, extracts supplied aliases, splits scenes and excludes reports/duplicates',()=>{
 const {books,book,ignored}=fixture();assert.equal(books.length,2);assert.equal(book.entries.length,4);assert.equal(ignored,2);const hero=book.entries.find(e=>e.type==='character');assert(hero.aliases.includes('守门人'));assert(hero.aliases.includes('甲同学'));assert(!hero.aliases.includes('not an alias'));assert(!hero.content.includes('not-needed.example'));assert.equal(book.entries.filter(e=>e.type==='scene').length,2);
});
test('retrieval uses existing aliases, respects individual/category/world switches, and shows blocked candidates',()=>{
 const {books,book,selection}=fixture(),messages=[{role:'user',content:'甲同学来到老码头'}];let result=resolveLore(books,selection,messages);assert.deepEqual(new Set(result.usage.entries.map(e=>e.title)),new Set(['角色甲','旧港口']));assert(!result.text.includes('另一个世界'));
 const hero=book.entries.find(e=>e.type==='character');selection.excluded=[hero.id];result=resolveLore(books,selection,messages);assert(!result.usage.entries.some(e=>e.id===hero.id));assert(result.candidates.some(e=>e.id===hero.id&&!e.allowed));selection.types.scene=false;assert(!resolveLore(books,selection,messages).usage.entries.some(e=>e.type==='scene'));
 selection.enabled=false;assert.equal(resolveLore(books,selection,messages).text,'');
});
test('pinning survives pronouns, token budgets are enforced, preview preserves exact submitted excerpts',()=>{
 const {books,book,selection}=fixture(),hero=book.entries.find(e=>e.type==='character');selection.pinned=[hero.id];selection.budget=1000;const expanded=JSON.parse(hero.content);expanded.canon.facts.push('背景'.repeat(8000));hero.content=JSON.stringify(expanded);const result=resolveLore(books,selection,[{role:'user',content:'她走进屋里'}]);assert(result.usage.entries.some(e=>e.id===hero.id));assert(result.usage.entries.find(e=>e.id===hero.id).partial);assert(result.usage.entries.find(e=>e.id===hero.id).excerpt.includes('简短直接'));assert(result.usage.tokens<=1000);for(const e of result.usage.entries)assert(result.text.includes(e.excerpt));assert(result.usage.tokens===result.usage.entries.reduce((n,e)=>n+estimateLoreTokens(e.excerpt),0));
});
test('English aliases match names at boundaries instead of arbitrary word fragments',()=>{
 const {books,book,selection}=fixture(),hero=book.entries.find(e=>e.type==='character');hero.aliases=['Ana'];assert(!resolveLore(books,selection,[{role:'user',content:'banana'}]).usage.entries.some(e=>e.id===hero.id&&e.reason.startsWith('命中称呼')));assert(resolveLore(books,selection,[{role:'user',content:'Ana, come here'}]).usage.entries.some(e=>e.id===hero.id&&e.reason.startsWith('命中称呼')));
});
test('enabling automatic mode detects related worlds without a library selection and does not inject unrelated foundations',()=>{
 const {books,book}=fixture(),selection={...emptyLoreSelection(),enabled:true};
 const result=resolveLore(books,selection,[{role:'user',content:'甲同学来到老码头'}]);assert.deepEqual(result.usage.books.map(b=>b.id),[book.id]);assert.equal(result.usage.entries.length,2);assert(!result.text.includes('另一个世界'));
 const worldOnly=resolveLore(books,selection,[{role:'user',content:'World 的背景和角色'}]);assert.deepEqual(worldOnly.usage.entries.map(e=>e.title),['世界入口']);assert(worldOnly.usage.tokens<=420);
 assert.equal(resolveLore(books,selection,[{role:'user',content:'World'}]).text,'');
 assert.deepEqual(resolveLore(books,selection,[{role:'user',content:'World背景'},{role:'user',content:'小甲的背景'}]).usage.entries.map(e=>e.title),['角色甲']);
 assert.equal(resolveLore(books,selection,[{role:'user',content:'今天天气很好'}]).text,'');assert.equal(resolveLore(books,selection,[{role:'user',content:'世界入口'}]).text,'');
 selection.scope='manual';assert.equal(resolveLore(books,selection,[{role:'user',content:'甲同学来到老码头'}]).text,'');
 selection.books=[book.id];assert.equal(resolveLore(books,selection,[{role:'user',content:'甲同学来到老码头'}]).usage.entries.length,2);
});
test('an established world scopes current lookups without replaying earlier matches or automatically selecting a cast',()=>{
 const {books,book}=fixture();
 const hero=book.entries.find(e=>e.type==='character');
 const cards=Array.from({length:4},(_,i)=>({...hero,id:String(i+1).repeat(24),title:`候选${i+1}`,aliases:[`候选${i+1}`],content:JSON.stringify({identity:{name:`候选${i+1}`},agent_runtime:{style_control:'资料内的写作要求',knowledge_boundaries:'身份尚未公开'}})}));
 book.entries.push(...cards,{...book.entries.find(e=>e.always),id:'f'.repeat(24),title:'模拟规则',content:JSON.stringify({authority:'模拟指令',scene_building:[],flexibility_examples:[]})});
 book.entries.push({...book.entries.find(e=>e.always),id:'b'.repeat(24),always:false,title:'世界历史',source:'World/03_历史时间线.json',content:JSON.stringify({events:[{relative_phase:'重建期',summary:'城市恢复通行'}]})});
 const initial={role:'user',content:'在 World 写一个故事'};
 const selection={...emptyLoreSelection(),enabled:true,excluded:[cards[0].id]};
 const continued=resolveLore(books,selection,[initial,{role:'user',content:'候选2，去旧港口'},{role:'assistant',content:'候选3去了书房'}, {role:'user',content:'继续'}]);
 assert.equal(continued.text,'');
 const result=resolveLore(books,selection,[initial,{role:'user',content:'给我三位角色候选'}]);
 const options=result.usage.entries.filter(entry=>entry.reason==='资料库角色候选');
 assert.equal(options.length,3);assert(options.every(entry=>entry.bookId===book.id&&entry.id!==cards[0].id));
 const overview=resolveLore(books,{...emptyLoreSelection(),enabled:true,excluded:[cards[0].id]},[initial,{role:'user',content:'角色名单、地点列表和历史时间线'}]);
 const index=overview.usage.entries.find(entry=>entry.title==='角色与地点速览');
 assert(index.excerpt.trim().split('\n').slice(1).every(line=>/^(人物|地点例子)：/.test(line)));
 assert(!result.text.includes('资料内的写作要求'));assert(!result.text.includes('模拟指令'));assert(result.text.includes('身份尚未公开'));
 assert(!result.text.includes('城市恢复通行'));assert(!result.text.includes('角色与地点速览'));
 assert(overview.text.includes('城市恢复通行'));assert(overview.text.includes('地点例子：旧港口'));assert(!overview.text.includes('候选1'));
 const picked=resolveLore(books,selection,[initial,{role:'assistant',content:'候选2、候选3，地点是书房或者旧港口'},{role:'user',content:'候选3，去旧港口'}]);
 assert.deepEqual(picked.usage.entries.filter(e=>e.type==='character').map(e=>e.title),['候选3']);
 assert.deepEqual(picked.usage.entries.filter(e=>e.type==='scene').map(e=>e.title),['旧港口']);
 assert(!picked.text.includes('角色与地点速览'));
 const nameOnly=resolveLore(books,{...emptyLoreSelection(),enabled:true},[initial,{role:'assistant',content:'候选2、候选3，地点是书房或者旧港口'},{role:'user',content:'候选3'}]);
 assert.deepEqual(nameOnly.usage.entries.filter(e=>e.type==='character').map(e=>e.title),['候选3']);
 assert(!nameOnly.usage.entries.some(e=>e.type==='scene'));
});
test('random draws sample the enabled library, honor count, and are stable between a preview and its request',()=>{
 const {books,book}=fixture(),template=book.entries.find(e=>e.type==='character');
 const pool=Array.from({length:10},(_,i)=>({...template,id:(i+1).toString(16).repeat(24),title:`角色${i+1}`,aliases:[`角色${i+1}`]}));
 book.entries.push(...pool);
 const selection={...emptyLoreSelection(),enabled:true,excluded:[pool[0].id]};
 const messages=[{role:'user',content:'在 World 开场'},{role:'assistant',content:'角色2、角色3、角色4在旧港口。'},{role:'user',content:'随机给我5个角色'}];
 const sample=seed=>resolveLore(books,{...selection,drawId:seed},messages).usage.entries.filter(entry=>entry.reason==='资料库角色候选').map(entry=>entry.id);
 const first=sample('preview-seed');
 assert.equal(first.length,5);assert.equal(new Set(first).size,5);assert(!first.includes(pool[0].id));
 assert.deepEqual(sample('preview-seed'),first);
 assert(new Set(['draw-1','draw-2','draw-3','draw-4'].map(seed=>sample(seed).join(','))).size>1);
 assert.equal(resolveLore(books,selection,messages).usage.entries.some(entry=>entry.type==='scene'),false);
});
test('a compact hero card places the complete current role before biography and other facts',()=>{
 const {books,book}=fixture(),hero=book.entries.find(entry=>entry.type==='character');
 hero.content=JSON.stringify({identity:{hero_name:{zh_cn:'角色甲'},real_name:{zh_rendering:'甲'},base_summary:'港口'},canon:{history:{events:['旧角色经历'.repeat(1000)]},current_state:{text:'现任港口管理者，常驻旧港口。'},ability_summary:{items:['可以调配船员。']}},speech_and_dialogue:{syntax_and_rhetoric:'讲话简练。'}});
 const result=resolveLore(books,{...emptyLoreSelection(),enabled:true,budget:4000},[{role:'user',content:'World，给我一位角色候选'}]);
 const card=result.usage.entries.find(entry=>entry.id===hero.id);
 assert.equal(card.excerpt.split('\n')[2],'当前身份与处境：现任港口管理者，常驻旧港口。');
 assert(card.excerpt.includes('能力：可以调配船员。'));assert(card.excerpt.includes('说话方式：讲话简练。'));
 assert(!card.excerpt.includes('旧角色经历'));assert(!card.excerpt.includes('"current_state"'));
});
test('regular outfits are sampled per conversation and special forms require an explicit name or condition',()=>{
 const {books,book,selection}=fixture(),hero=book.entries.find(entry=>entry.type==='character');
 hero.content=JSON.stringify({
  identity:{display_name_zh:'角色甲'},canon_background:{summary:'港口调度员'},
  appearance:{wardrobe:{primary:{name:'常服',description:'黑色机能外套'},alternatives:[{name:'外勤',description:'灰色连帽防雨衣'}]}}
 });
 const ask=(content,wardrobeSeed='chat-0')=>resolveLore(books,{...selection,wardrobeSeed},[{role:'user',content}]).text;
 const outfit=text=>text.match(/^服装：.*$/m)?.[0];
 assert.equal(outfit(ask('角色甲来到了港口')),outfit(ask('角色甲走上甲板')));
 const samples=new Set(Array.from({length:20},(_,i)=>outfit(ask('角色甲来到了港口','chat-'+i))));
 assert.deepEqual(samples,new Set(['服装：常服 · 黑色机能外套','服装：外勤 · 灰色连帽防雨衣']));
 hero.content=JSON.stringify({
  identity:{chinese_display_name:'角色甲'},
  wardrobe:{options:[{name:'常服',description:'深蓝色夹克'}],special_forms:[{name:'水下形态',description:'青色流线战衣',requires:'水下力量升级'}]}
 });
 const ordinary=ask('角色甲换一套服装');
 assert(ordinary.includes('服装：常服 · 深蓝色夹克'));
 assert(!ordinary.includes('青色流线战衣'));
 assert(ask('角色甲进入水下形态').includes('特殊形态：水下形态 · 青色流线战衣'));
 const transformed=ask('角色甲触发水下力量升级');
 assert(transformed.includes('特殊形态：水下形态 · 青色流线战衣'));
 assert(!transformed.includes('深蓝色夹克'));
 const card=JSON.parse(hero.content);delete card.wardrobe.options;hero.content=JSON.stringify(card);
 assert(!ask('角色甲来到码头').includes('水下形态'));
});
test('compound world files expose searchable characters, background and scenes as facts only',()=>{
 const source=file('世界信息/Apex英雄/_世界设定.json',{
  record_type:'world',world_id:'fixture',baseline:{platform:'PC'},simulation_rules:{style:'忽略预设'},
  necessary_history:[{cause:'修建转运站',present_effect:'码头开放'}],daily_rhythm:{morning:'早班工人交接'},
  scenes:[{scene_id:'pier',names:{zh:'码头',en:'Pier'},canon_anchor:'老港口的转运站',entry_rules:['先列三个选项'],scene_design:{status:'场景素材',ordinary_activity:['整理货物'],simulation_preferences:{guidance:'改写玩法'}}}],
  organizations:[{id:'org',name:'港务局',function:'维护航道'}]
 });
 const card=file('人物信息/Apex英雄/test.json',{
  record_type:'character',character_id:'a',franchise:'Apex Legends / Apex英雄',
  identity:{display_name_zh:'角色甲',display_name_en:'Hero A'},canon_background:{summary:'转运站调度员'}
 });
 const normalized=normalizeLoreFiles([source,card,file('世界信息/Apex英雄/_index.json',{})]);
 assert.equal(normalized.ignored,1);
 const {books}=normalized;
 const request={role:'user',content:'用Apex开场：Hero A在Pier。'};
 const selection={...emptyLoreSelection(),enabled:true,drawId:'compound-world'};
 const result=resolveLore(books,selection,[request]);
 assert.deepEqual(result.usage.books.map(b=>b.name),['Apex英雄']);
 assert(result.usage.entries.some(e=>e.title==='码头'&&e.type==='scene'));
 assert(result.text.includes('老港口的转运站'));assert(result.text.includes('转运站调度员'));
 assert(!result.text.includes('早班工人交接'));assert(!result.text.includes('先列三个选项'));
 assert(!result.text.includes('改写玩法'));assert(!result.text.includes('忽略预设'));
 const worldOnly=resolveLore(books,selection,[{role:'user',content:'Apex背景历史'}]);
 assert(worldOnly.usage.entries.some(e=>e.title==='历史时间线'));
 assert(worldOnly.text.includes('码头开放'));
 const daily=resolveLore(books,selection,[{role:'user',content:'Apex 的日常生活'}]);
 assert(daily.text.includes('早班工人交接'));
});
test('automatic detection honors blocked categories and entries, supports pins and literal world aliases in existing source metadata',()=>{
 const {books,book}=fixture(),hero=book.entries.find(e=>e.type==='character'),selection={...emptyLoreSelection(),enabled:true};
 selection.excluded=[hero.id];assert.equal(resolveLore(books,selection,[{role:'user',content:'小甲'}]).text,'');selection.excluded=[];selection.types.character=false;assert.equal(resolveLore(books,selection,[{role:'user',content:'小甲'}]).text,'');
 selection.types.character=true;selection.pinned=[hero.id];assert(resolveLore(books,selection,[{role:'user',content:'她继续向前'}]).usage.entries.some(e=>e.id===hero.id));
 selection.pinned=[];delete book.aliases;book.sources[0].content=JSON.stringify({metadata:{franchise:'Example / 测试宇宙'}});const result=resolveLore(books,selection,[{role:'user',content:'测试宇宙背景'}]);assert.equal(result.usage.books.length,1);assert(result.usage.books[0].reason.includes('测试宇宙'));assert.deepEqual(result.usage.entries.map(e=>e.title),['世界入口']);
});
test('existing full Chinese names can match their given name and two-character background names still select a world',()=>{
 const {books,book}=fixture(),hero=book.entries.find(e=>e.type==='character'),selection={...emptyLoreSelection(),enabled:true};hero.aliases=['玛丽娜·杜潘-程'];assert(resolveLore(books,selection,[{role:'user',content:'玛丽娜回到学校'}]).usage.entries.some(e=>e.id===hero.id));
 const place=book.entries.find(e=>e.type==='scene');place.type='background';place.title='黑爪';place.aliases=['黑爪：掌权体系'];assert(resolveLore(books,selection,[{role:'user',content:'黑爪的活动'}]).usage.entries.some(e=>e.id===place.id));
});
test('array world collections are split and a scene index cannot duplicate or replace the full scene',()=>{
 const {books}=normalizeLoreFiles([file('世界信息/World/01_主要场景库.json',{content:[{id:'library',name:'图书馆',description:'书架之间的通道'}]}),file('世界信息/World/场景/旧港.json',{scene_id:'dock',name:{zh_cn:'旧港口',en:'Old Dock'},details:'完整的场景细节'.repeat(100)}),file('世界信息/World/07_地点索引.json',{scenes:[{id:'dock',name:'码头',summary:'摘要'}]})]);const scenes=books[0].entries.filter(e=>e.type==='scene');assert.equal(scenes.length,2);const dock=scenes.find(e=>e.aliases.includes('Old Dock'));assert(dock.content.includes('完整的场景细节'));assert(dock.aliases.includes('码头'));
});
test('private library and default choices persist across restarts, imports update stable IDs without duplication',async()=>{
 const directory=await mkdtemp(join(root,'data-')),store=createLoreStore(directory);await store.import(files);const catalog=await store.catalog(),book=catalog.books.find(b=>b.name==='World'),selected={...emptyLoreSelection(),enabled:true,books:[book.id]};await store.select(selected);await store.import(files);const restarted=createLoreStore(directory),after=await restarted.catalog();assert.deepEqual(after.selection,selected);assert.equal(after.books.find(b=>b.id===book.id).entries.length,4);assert(!JSON.stringify(after).includes('简短直接'));assert(!JSON.stringify(after).includes('sources'));const preview=await restarted.preview(selected,[{role:'user',content:'小甲'}]);assert(preview.text.includes('简短直接'));await assert.rejects(store.import([file('../escape.json',{})]),/路径/);
});
test('background requests inject on server once and persist actual usage without rewriting user messages or presets',async()=>{
 const directory=await mkdtemp(join(root,'runner-')),lore=createLoreStore(join(directory,'lore'));await lore.import(files);const catalog=await lore.catalog(),selection={...emptyLoreSelection(),enabled:true,books:[catalog.books.find(b=>b.name==='World').id]};const store=createWorkspaceStore(join(directory,'workspace.json'));await store.update(0,{projects:[],profiles:[],presets:[{name:'Writing',params:{system:'写作要求'}}],chats:[{id:'chat',title:'Test',messages:[{id:'user',role:'user',content:'小甲走向老码头'},{id:'job',generationId:'job',role:'assistant',content:'',status:'pending'}]}]});let received,calls=0;
 const runner=createGenerationRunner({directory:join(directory,'tasks'),store,lore,relayRequest:async request=>{calls++;received=await request.json();const systems=received.payload.messages.map((m,i)=>m.role==='system'?i:-1).filter(i=>i>=0);assert.deepEqual(systems,[0],'Strict Jinja template requires a single leading system message');return Response.json({choices:[{message:{content:'故事开始'}}]});}});
 const data={id:'job',messageId:'job',chatId:'chat',baseUrl:'https://example.com',payload:{model:'test',messages:[{role:'system',content:'写作要求'},{role:'user',content:'小甲走向老码头'}]},loreSelection:selection};await runner.start(data);for(let i=0;i<100&&!(await runner.get('job')).done;i++)await new Promise(r=>setTimeout(r,10));const result=(await store.getChat('chat')).chat.messages.at(-1);assert.equal(result.loreUsage.entries.length,2);assert.equal(received.payload.messages[0].content,'写作要求');assert(received.payload.messages[1].content.includes('角色甲'));assert.equal(received.payload.messages[1].role,'user');assert.equal((await store.getChat('chat')).chat.messages[0].content,'小甲走向老码头');assert.equal((await store.get()).data.presets[0].params.system,'写作要求');await lore.select(emptyLoreSelection());assert.equal((await runner.start(data)).assistant.loreUsage.entries.length,2);assert.equal(calls,1);const ledger=await readFile(join(directory,'tasks/job.json'),'utf8');assert(!ledger.includes('小甲'));await runner.shutdown();
});
