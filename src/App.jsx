import React,{useEffect,useState,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {Layers,Plus,Settings2,ArrowUpRight,FileInput,Download,FileText,BookOpen,ChevronDown,ChevronRight,Check,Copy,ClipboardPaste,MessagesSquare,History,Archive,RotateCcw,Search,SquarePen,ArrowRight,MessageSquareText,PanelLeft,LoaderCircle,X,Monitor,SlidersHorizontal,Info,Fingerprint,LockKeyhole} from 'lucide-react'
import {PRINCIPLES,DEMO,FOCUS} from './research'
import {call,readFile,makeRun,notes,numberLines,serviceNames} from './local'
const blank=()=>({id:crypto.randomUUID(),title:'',text:'',rules:PRINCIPLES,source:'直接输入',focus:'auto',feedback:'',runs:[],date:new Date().toISOString()})
import Config from './Config'
const ordered=a=>a.sort((a,b)=>b.date.localeCompare(a.date))
const label=d=>d.title||'未命名研究'
const intro='输入一个卡住的研究问题，或粘贴访谈、观察记录和论文片段。\n\n例如：有些居民几乎没有在会上发言，却改变了最终方案。用发言次数衡量参与程度，遗漏了什么？'

function Dialog({title,close,children,wide}){
 const ref=useRef()
 useEffect(()=>{ref.current.showModal();return()=>ref.current?.close()},[])
 return <dialog className={wide?'wide':''} ref={ref} onCancel={e=>{e.preventDefault();close()}}><div className="dlgTitle"><h2>{title}</h2><button title="关闭" onClick={close}><X/></button></div><section>{children}</section></dialog>
}
function Illustration(){
 return <svg className="ill" viewBox="0 0 272 144" aria-hidden="true">
 <defs><pattern id="grid" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".75" fill="#adc6bc"/></pattern></defs>
 <ellipse cx="136" cy="75" rx="130" ry="62" fill="url(#grid)"/>
 <g strokeWidth="1.35" fill="none">
 <path d="M44 82 L85 40 L127 83 L192 36 L222 89 L156 114 L85 40 M44 82L89 110L192 36" stroke="#9cbeb1" strokeDasharray="3 4"/>
 <path d="M44 82Q86 35 127 83T222 89" stroke="#227464" strokeWidth="2"/>
 <circle cx="127" cy="83" r="30" stroke="#92bbab" fill="#e4f3e9" fillOpacity=".6"/>
 <circle cx="127" cy="83" r="20" stroke="#278171"/>
 <g fill="#fff" stroke="#398173" strokeWidth="2">{[[44,82],[85,40],[89,110],[156,114],[222,89]].map(([cx,cy])=><circle key={cx} {...{cx,cy}} r="4.5"/>)}</g>
 <circle cx="127" cy="83" r="8" fill="#126653"/><path fill="#D79543" d="M192 24Q193 35 204 36Q193 37 192 48Q191 37 180 36Q191 35 192 24"/>
 </g></svg>
}
function Manual({run,answer,setAnswer,finish,copy}){
 return <div className="stack"><div><div className="row between"><label>1　把提示词发给你使用的 AI</label><button className="line" onClick={()=>copy(run.rules+'\n\n'+run.body)}><Copy/>复制完整提示词</button></div>
 <details><summary>预览工作约定和编号材料</summary><pre className="preview">{run.rules+'\n\n'+run.body}</pre></details></div>
 <label>2　把回答粘贴到这里<textarea id="reply" rows="8" placeholder="可粘贴 AI 的回答，也可在这里写下自己的分析。" value={answer} onChange={e=>setAnswer(e.target.value)}/></label>
 <button id="finish" className="primary full" disabled={!answer.trim()} onClick={()=>finish(run,answer)}>保存到工作台 <ArrowRight/></button></div>
}
function App(){
 const [doc,update]=useState(null),[list,setList]=useState([]),[cfg,setCfg]=useState(null)
 const [modal,open]=useState(''),[err,error]=useState(''),[toast,say]=useState(''),[busy,wait]=useState(''),[filter,search]=useState('')
 const [saved,status]=useState(''),[idx,select]=useState(0),[fold,foldNav]=useState(false),[pending,setRun]=useState(null),[answer,setAnswer]=useState(''),[edit,editing]=useState(false)
 const timer=useRef(),file=useRef(),saveTimer=useRef(),latest=useRef(null),dirty=useRef(false)
 function inform(v){say(v);clearTimeout(timer.current);timer.current=setTimeout(()=>say(''),3000)}
 function fail(e){error(e.message||String(e))}
 function copy(text){call('copy',{text}).then(()=>inform('已复制到剪贴板')).catch(fail)}
 function show(m=''){error('');open(m)}
 function switchTo(p){latest.current=p;dirty.current=false;update(p);select(Math.max(0,p.runs.length-1));editing(false);status('');show();setAnswer('')}
 useEffect(()=>{call('start').then(async({list,config,unread})=>{
  setCfg(config);setList(ordered(list));switchTo(list.length?await call('get',{uid:list[0].uid}):blank())
  if(unread)error('有 '+unread+' 份记录无法读取，已保留原文件。')
 }).catch(fail)
 const flush=async({data})=>{if(data.action==='flush')await call('close',{saved:await persist()?'yes':'no'})}
 window.chrome.webview.addEventListener('message',flush)
 return()=>window.chrome.webview.removeEventListener('message',flush)
 },[])
 async function persist(){
  clearTimeout(saveTimer.current)
  if(!dirty.current)return true
  const d=latest.current
  try{
   await call('save',{doc:d})
   setList(old=>ordered([{uid:d.id,title:d.title,date:d.date},...old.filter(x=>x.uid!==d.id)]))
   if(latest.current===d){dirty.current=false;status('已保存到本机')}
   return true
  }catch(e){status('保存失败');fail(e);return false}
 }
 function patch(change,fast=false){
  const before=latest.current
  const d={...before,...change,date:new Date().toISOString()}
  if('title' in change)d.custom=!!change.title
  if(!before.custom&&'text' in change&&!('title' in change))d.title=change.text.trim().split('\n')[0].slice(0,24)
  latest.current=d;dirty.current=true;update(d);status('保存中…');clearTimeout(saveTimer.current)
  if(fast)persist();else saveTimer.current=setTimeout(persist,230)
 }
 async function pick(uid){
  if(busy||!(await persist()))return
  try{switchTo(uid?await call('get',{uid}):blank());search('')}catch(e){fail(e)}
 }
 async function archive(){
  if(!(await persist()))return
  try{await call('archive',{uid:doc.id});setList(list.filter(x=>x.uid!==doc.id));switchTo(blank());inform('已移入本机 archived 文件夹')}catch(e){fail(e)}
 }
 async function load(f){
  if(!f)return
  wait('import');error('')
  try{
   const text=await readFile(f)
   if(!(await persist()))return
   switchTo(blank());patch({source:f.name,text,title:f.name.replace(/\.[^.]+$/,'')},true)
   inform('已导入为新研究。分析前请核对提取的文字。')
  }catch(e){fail(e)}finally{wait('')}
 }
 async function demo(){
  if(!(await persist()))return
  switchTo(blank());patch({title:'社区协商中的参与编码',source:'虚构示例',text:DEMO},true)
 }
 function finish(run,result){
  const {body,...rest}=run
  const entry={...rest,output:result.trim(),draft:result.trim(),at:new Date().toLocaleString('zh-CN')}
  if(!entry.output)return
  const runs=[...latest.current.runs,entry]
  patch({runs,feedback:''},true);select(runs.length-1);editing(false);setAnswer('');show();inform('已保留第 '+runs.length+' 轮记录')
 }
 async function analyze(previous){
  error('')
  try{
   const run=makeRun(doc,cfg,previous)
   if(cfg.provider==='manual'){
    if(pending?.body!==run.body||pending?.rules!==run.rules)setAnswer('')
    setRun(run);show('manual');return
   }
   if(!(await persist()))return
   wait('run')
   const out=await call('run',{system:run.rules,body:run.body})
   finish(run,out)
  }catch(e){fail(e)}finally{wait('')}
 }
 async function exportDoc(){
  try{if(await call('export',{text:notes(doc)}))inform('已导出 Markdown 记录')}catch(e){fail(e)}
 }
 function changeResult(draft){const runs=doc.runs.slice();runs[idx]={...runs[idx],draft};patch({runs})}
 if(!doc)return <div style={{padding:50}}>{err||'正在读取本机工作记录…'}</div>
 const r=doc.runs[idx],manual=cfg.provider==='manual',length=doc.text.length
 const filtered=list.filter(s=>label(s).toLowerCase().includes(filter.toLowerCase()))
 const notice=err?<div className="error" role="alert">{err}<button onClick={()=>error('')}><X/></button></div>:null
 const msg=toast&&<div className="toast" role="status"><Check/>{toast}</div>
 return <div className={'app '+(fold?'fold':'')}>
 <aside><div className="brand"><span><Layers/></span>Deepserch</div>
 <button id="new" className="new" disabled={!!busy} onClick={()=>pick()}><Plus/>新建研究</button>
 <div className="find"><Search/><input value={filter} onChange={e=>search(e.target.value)} placeholder="搜索研究标题"/></div>
 <div className="caps">最近研究<span>{list.length}</span></div>
 <div className="recent">{filtered.map(s=><button key={s.uid} className={s.uid===doc.id?'active':''} title={label(s)} disabled={!!busy} onClick={()=>pick(s.uid)}><FileText/><div><strong>{label(s)}</strong><time>{new Date(s.date).toLocaleDateString('zh-CN')}</time></div></button>)}
 {!filtered.length&&<p>{filter?'没有匹配的标题':'开始记录后，研究会保存在这里。'}</p>}</div>
 <button className="mode" disabled={!!busy} onClick={()=>show('config')}><Settings2/><div><strong>模型设置</strong><span>{manual?'手动对话 · 无需密钥':serviceNames[cfg.provider]+' · '+cfg.model}</span></div><ChevronRight/></button></aside>
 <main><header><button title="收起或展开侧栏" onClick={()=>foldNav(!fold)}><PanelLeft/></button><div className="bread">研究工作台</div>
 <span className="status">{saved==='已保存到本机'?<Check/>:<Monitor/>}{saved||'仅本机存储'}</span>
 <button id="export" disabled={!!busy||(!doc.text&&!r)} className="line" onClick={exportDoc}><Download/>导出记录</button>
 <button title="使用说明" onClick={()=>show('help')}><Info/></button></header>
 <div className="content"><div className="headline"><div className="title"><input aria-label="研究标题" id="title" maxLength={90} value={doc.title} placeholder="未命名研究" disabled={!!busy} onChange={e=>patch({title:e.target.value})}/><SquarePen/></div>
 <button title="归档到本机文件夹" disabled={!!busy||(!doc.title&&!doc.text&&!r)} onClick={()=>show('archive')}><Archive/></button></div>
 {!modal&&notice}
 <div className="panels">
 <article className="left"><div className="bar"><h2><FileText/>研究材料</h2>
 <button id="demo" disabled={!!busy} onClick={demo}><BookOpen/>试用示例</button>
 <button className="line" disabled={!!busy} onClick={()=>file.current.click()}><FileInput/>导入文件</button>
 <input hidden ref={file} type="file" accept=".txt,.md,.docx,.pdf" onChange={e=>{load(e.target.files[0]);e.target.value=''}}/></div>
 <div className="editor"><textarea id="material" aria-label="研究材料" disabled={!!busy} value={doc.text} placeholder={intro} onChange={e=>patch({text:e.target.value})}/>
 <small><span title={doc.source}>{busy==='import'?'正在读取…':doc.source==='直接输入'?'PDF · DOCX · TXT · MD':doc.source}</span><span className={length>38000?'over':''}>{length.toLocaleString()} / 38,000</span></small></div>
 <div className="leftBottom">
 <label>本轮关注<select disabled={!!busy} value={doc.focus} onChange={e=>patch({focus:e.target.value})}>{FOCUS.map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</select></label>
 <button className="rules" disabled={!!busy} onClick={()=>show('rules')}><SlidersHorizontal/>十项工作约定 <span>{doc.rules===PRINCIPLES?'默认':'已调整'}</span><ChevronRight/></button>
 <button id="analyze" disabled={!!busy} className="primary full" onClick={()=>analyze()}>{manual?'生成分析提示词':'从当前材料开始分析'}<ArrowRight/></button>
 <small>{manual?'手动对话 · 复制提示词，在 AI 中使用后粘贴回答':('将发送本轮材料至 '+(cfg.provider==='custom'?new URL(cfg.baseUrl).host:serviceNames[cfg.provider])+' · '+cfg.model)}</small>
 </div></article>
 <article className="right"><div className="bar"><h2><MessagesSquare/>分析与修订</h2>
 {r?<select aria-label="查看历史轮次" id="round" value={idx} disabled={!!busy} onChange={e=>{select(+e.target.value);editing(false)}}>{doc.runs.map((x,i)=><option key={i} value={i}>第 {i+1} 轮 · {x.base?'修订':'分析'}</option>)}</select>:<span className="pill">{serviceNames[cfg.provider]}</span>}</div>
 {busy==='run'?<div className="empty"><LoaderCircle className="spin"/><h3>正在分析材料</h3><p>等待 {serviceNames[cfg.provider]} 返回回答…</p><button className="line" onClick={()=>call('cancel')}>停止分析</button></div>:!r?<div className="empty">
 <Illustration/><h3>从一处具体的矛盾开始</h3><p>用同一份材料对照不同解释，<br/>看看下一步究竟要改变什么。</p>
 <button className="line" disabled={!!busy} onClick={()=>length?analyze():demo()}>{!length?'载入虚构案例':manual?'粘贴 AI 回答':'开始分析'}<ArrowUpRight/></button>
 </div>:<>
 <div className="meta row"><small>{r.model} · {r.at}</small><button title="复制回答" onClick={()=>copy(r.draft)}><Copy/></button><button onClick={()=>editing(!edit)} disabled={!!busy}><SquarePen/>{edit?'完成':'编辑'}</button></div>
 {r.material!==doc.text&&<div className="change">材料已更改，修订仍使用第 {idx+1} 轮的材料。要分析新材料，请从左侧重新开始。</div>}
 {edit?<textarea aria-label="编辑回答" className="result edit" value={r.draft} onChange={e=>changeResult(e.target.value)}/>:<div className="result" key={idx}>{r.draft.split('\n').map((l,i)=>/^#+\s/.test(l)?<h3 key={i}>{l.replace(/^#+\s/,'')}</h3>:<div key={i}>{l||'\u00a0'}</div>)}</div>}
 <div className="feedback">
 <button className="inspect" onClick={()=>show('sources')}><History/>核对本轮材料与回答原文<ChevronRight/></button>
 <textarea id="feedback" rows="3" placeholder="哪里需要修改？可以反驳原回答，或补充新材料…" value={doc.feedback} maxLength={8000} onChange={e=>patch({feedback:e.target.value})}/>
 <div className="row between"><small>保留旧版，新增一轮</small><button id="revise" className="primary" disabled={!!busy||!doc.feedback.trim()} onClick={()=>analyze(r)}>{manual?'生成修订提示词':'根据意见修订'}<ArrowRight/></button></div>
 </div></>}
 </article></div></div></main>
 {!modal&&msg}
 {modal&&<Dialog title={({help:'如何使用 Deepserch',archive:'归档研究',config:'模型设置',rules:'十项工作约定',manual:pending?.base?'手动修订':'手动分析',sources:'本轮依据 · 第 '+(idx+1)+' 轮'})[modal]} close={()=>show()} wide={['manual','sources','rules'].includes(modal)}>
 {notice}
 {modal==='config'&&<Config config={cfg} accept={async args=>{try{setCfg(await call('config',args));show();inform('模型设置已保存')}catch(e){fail(e)}}}/>}
 {modal==='archive'&&<div className="stack"><p>将「{label(doc)}」移出最近研究，并把记录移到本机 archived 文件夹。可在退出后将文件移回 notes 恢复。</p><button className="primary" onClick={archive}>确认归档</button></div>}
 {modal==='rules'&&<div className="stack"><p>修改会自动保存，仅用于此研究之后的分析。每轮实际使用的约定会单独保留。</p><textarea rows="14" value={doc.rules} onChange={e=>patch({rules:e.target.value})}/><div className="row between"><button className="line" onClick={()=>patch({rules:PRINCIPLES})}><RotateCcw/>恢复默认</button><small>{doc.rules.length} / 14,000</small><button className="primary" onClick={()=>show()}>完成</button></div></div>}
 {modal==='manual'&&<Manual run={pending} answer={answer} setAnswer={setAnswer} finish={finish} copy={copy}/>}
 {modal==='sources'&&<div className="stack"><p>{r.source} · {r.focus} · {r.base?'修订第 '+r.base+' 轮':'初次分析'}</p><pre>{numberLines(r.material)}</pre>{r.feedback&&<><h3>修订意见</h3><pre>{numberLines(r.feedback,'R')}</pre></>}<h3>收到的回答原文</h3><pre>{r.output}</pre><details><summary>本轮工作约定</summary><pre>{r.rules}</pre></details></div>}
 {modal==='help'&&<div className="stack help"><h3>01　准备材料</h3><p>输入原话，或导入 32 MB 内的文本型 PDF、Word（.docx）、TXT、Markdown。导入和示例会新建研究。扫描件需先做 OCR。分析前请核对文本，材料上限 38,000 字符。</p><h3>02　取得回答</h3><p>默认手动对话。复制完整提示词给 AI，再粘贴回答。也可在模型设置中选择云端 API 或本机 Ollama。软件不含模型和额度。</p><h3>03　修订与保存</h3><p>在任意轮次填写意见，修订会沿用该轮材料。导出包含各轮原文、编辑结果和约定。草稿与历史在 %LOCALAPPDATA%\Deepserch\notes 下以普通文本保存，请妥善管理。手动粘贴的回答请先点保存。</p><small>Deepserch　1.1　·　Windows x64</small></div>}
 {msg}</Dialog>}
 </div>
}
createRoot(document.getElementById('root')).render(<App/>)
if(CHECK)import('./check.js').then(x=>x.test())
