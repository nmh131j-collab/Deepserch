import {unzipSync} from 'fflate'
const requests=new Map()
const bridge=window.chrome.webview
bridge.addEventListener('message',({data:{id,value,error}})=>{
 const pair=requests.get(id)
 if(pair){requests.delete(id);error?pair.reject(Error(error)):pair.resolve(value)}
})
export function call(action,args={}){
 return new Promise((resolve,reject)=>{
  const id=crypto.randomUUID()
  requests.set(id,{resolve,reject})
  bridge.postMessage({...args,id,action})
 })
}
export const numberLines=(s,tag='M')=>s.split('\n').map((l,i)=>'['+tag+String(i+1).padStart(3,'0')+'] '+l).join('\n')
export const serviceNames={manual:'手动对话',gemini:'Google Gemini',openai:'OpenAI',deepseek:'DeepSeek',claude:'Claude',custom:'OpenAI 兼容接口',ollama:'Ollama'}
export function makeRun(doc,config,previous){
 const {rules,focus}=doc,material=previous?previous.material:doc.text, source=previous?previous.source:doc.source
 const feedback=previous?doc.feedback.trim():''
 if(!material.trim())throw Error('请先填写研究材料，或载入演示案例。')
 if(material.length>38000)throw Error('材料超过 38,000 字符，请先选取相关片段。')
 if(!rules.trim()||rules.length>14000)throw Error('请填写工作约定，最多 14,000 字符。')
 if(previous&&(!feedback||feedback.length>8000))throw Error('请填写修订意见，最多 8,000 字符。')
 if(previous&&(!previous.draft.trim()||previous.draft.length>16000))throw Error('待修订的回答不能为空，最多 16,000 字符。')
 let body=`请按工作约定处理以下研究材料。用中文，提供可核对的依据和判断摘要，不提供私下推演。
本轮关注：${focus==='auto'?'由材料决定；不要套框架':focus}。这只是关注，不预定结论。
来源：${source}
<研究材料>
${numberLines(material)}
</研究材料>`
 body+=previous?`
<上一轮可编辑结果>
${previous.draft}
</上一轮可编辑结果>
<研究者修订意见>
${numberLines(feedback,'R')}
</研究者修订意见>
优先回应研究者意见；明确指出撤回、保留、修订了什么，不把否定解释成支持。若意见含补充材料，用[R001]等标记定位。`:'\n优先简洁，通常约800至1600字；材料少时更短。不要求填满固定栏目。足以继续就停止扩展。'
 if(body.length+rules.length>95000)throw Error('内容和行号合计超过 95,000 字符，请减少材料或空行。')
 return {body,material,source,rules,focus,feedback,base:previous?doc.runs.indexOf(previous)+1:0,model:[serviceNames[config.provider],config.model].filter(Boolean).join(' ')}
}
export function notes(doc){
 let md='# '+(doc.title||'未命名研究')+'\n\nDeepserch · 研究工作记录\n\n## 当前输入 · '+doc.source+'\n\n'+numberLines(doc.text)+'\n\n## 当前工作约定\n\n'+doc.rules+'\n\n当前关注：'+doc.focus+'\n'
 for(const [i,r] of doc.runs.entries())md+=`
---

## 第 ${i+1} 轮 · ${r.base?'修订第 '+r.base+' 轮':'初次分析'}

${r.at} · ${r.model} · ${r.source} · ${r.focus}

### 本轮材料

${numberLines(r.material)}

### 研究者意见

${r.feedback?numberLines(r.feedback,'R'):'无'}

### 当前结果（含编辑）

${r.draft}

### 收到的回答原文

${r.output}

### 本轮工作约定

${r.rules}
`
 return md+(doc.feedback?'\n## 尚未提交的修订意见\n\n'+doc.feedback:'')
}
export async function readFile(file){
 if(file.size>32*1024*1024)throw Error('文件大于 32 MB。请拆分或粘贴需要的段落。')
 let buf=new Uint8Array(await file.arrayBuffer()),text=''
 const ext=file.name.split('.').pop().toLowerCase()
 if(ext==='pdf'){
  const pdf=await import('./pdf.min.mjs')
  pdf.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.min.mjs',location.href).href
  const job=pdf.getDocument({data:buf,isEvalSupported:false,useWasm:false,cMapUrl:location.origin+'/cmaps/',cMapPacked:true,standardFontDataUrl:location.origin+'/standard_fonts/'})
  try{
   const book=await job.promise
   for(let i=1;i<=book.numPages;i++){
    const p=await book.getPage(i),lines=await p.getTextContent()
    const t=lines.items.map(x=>(x.str??'')+(x.hasEOL?'\n':'')).join('').trim()
    if(t)text+='【第 '+i+' 页】\n'+t+'\n\n'
    p.cleanup()
    if(text.length>1000000)throw Error('文档内容过长。请拆分后再导入。')
   }
  }catch(e){if(e.name==='PasswordException')throw Error('请先在本地解锁 PDF 再导入。');throw e}
  finally{await job.destroy()}
 }else if(ext==='docx'){
  const key='word/document.xml'
  let size=0
  const xml=unzipSync(buf,{filter:f=>{
    if(f.name!==key)return false
    size+=f.originalSize;if(size>16777216)throw Error('Word 正文过大，请拆分文档。')
    return true
  }})[key]
  if(!xml)throw Error('没有找到 Word 正文，请另存为 DOCX。')
  const d=new DOMParser().parseFromString(new TextDecoder().decode(xml),'application/xml')
  if(d.querySelector('parsererror'))throw Error('Word 文件结构异常，请重新另存。')
  text=Array.from(d.getElementsByTagNameNS('*','p'),p=>Array.from(p.getElementsByTagNameNS('*','*'),el=>el.localName==='t'?el.textContent:el.localName==='tab'?'\t':el.localName==='br'?'\n':'').join('')).join('\n')
 }else if(ext==='txt'||ext==='md'){
  try{text=new TextDecoder('utf-8',{fatal:true}).decode(buf)}
  catch{text=new TextDecoder('gb18030').decode(buf)}
 }else throw Error('支持 PDF、DOCX、TXT、MD。旧版 DOC 请另存为 DOCX。')
 text=text.replace(/\r\n?/g,'\n').replaceAll('\0','').trim()
 if(!text)throw Error('未提取到文字。扫描件或图片请先做 OCR，或直接粘贴文本。')
 if(text.length>1000000)throw Error('文档内容过长。请拆分后再导入。')
 return text
}
