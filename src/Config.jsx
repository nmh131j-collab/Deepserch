import React,{useState} from 'react'
import {Check,LockKeyhole,RefreshCw,ArrowUpRight,LoaderCircle} from 'lucide-react'
import {call,serviceNames} from './local'

// These suggestions are not a promise of availability. The provider's live list takes precedence.
const presets={
 manual:[],custom:[],ollama:[],
 gemini:['gemini-4-carbon','gemini-4-neon','gemini-helium'],
 openai:['gpt-6.3-astra','gpt-6.2-sol','gpt-6.1-terra','gpt-6-luna'],
 claude:['claude-fable-5-2','claude-opus-5-6','claude-sonnet-5-6','claude-haiku-5-5'],
 deepseek:['deepseek-flash','deepseek-v4-pro']
}
const help={
 gemini:'使用 Google AI Studio 签发的 Gemini API Key，不是 OpenAI 的密钥。地址已填好。',
 openai:'使用 OpenAI 开发者平台签发的 API Key。这里走官方 Responses 接口。',
 claude:'使用 Anthropic 控制台签发的 Claude API Key。',
 deepseek:'使用 DeepSeek 开放平台签发的 API Key，不用填写接口地址。',
 custom:'服务商给了 Base URL 和密钥？在这里填写。仅支持 OpenAI 格式的 Chat Completions。',
 ollama:'连接本机 127.0.0.1:11434。启动 Ollama 后，获取已安装的模型。'
}
const names={manual:'手动对话 · 不用密钥',gemini:'Google Gemini · AI Studio',openai:'OpenAI · 官方 API',claude:'Claude · Anthropic',deepseek:'DeepSeek · 官方 API',custom:'OpenAI 兼容接口 · 自定义地址',ollama:'Ollama · 本机服务'}
function Models({provider,config,accept}){
 const current=provider===config.provider,local=provider==='ollama',manual=provider==='manual',custom=provider==='custom'
 const [key,token]=useState(''),[baseUrl,base]=useState(current?config.baseUrl||'':'')
 const [model,name]=useState(current?config.model:''),[free,manualId]=useState(false)
 const [list,results]=useState(null),[loading,setWait]=useState(false),[error,fail]=useState(''),[query,filter]=useState('')
 const kept=current&&config.hasKey&&(!custom||baseUrl===config.baseUrl)
 const options=list||[...new Set([current?config.model:'',...presets[provider]].filter(Boolean))]
 const matches=options.filter(m=>m.toLowerCase().includes(query.trim().toLowerCase()))
 const values=matches.includes(model)||!model?matches:[model,...matches]
 const reset=()=>{results(null);fail('');filter('')}
 async function fetchModels(){
  if(!kept&&!local&&!key.trim()){fail('先粘贴这个平台签发的 API Key，再获取模型。');return}
  fail('');setWait(true)
  try{
    const data=await call('models',{provider,key,baseUrl})
    results(data);manualId(false);filter('')
    name(data.includes(model)?model:'')
  }catch(e){fail(e.message)}
  finally{setWait(false)}
 }
 const typed=free||!options.length
 const noModel=!model.trim()
 const warning=custom&&baseUrl.trim()?baseUrl.trim():serviceNames[provider]
 return <form className="stack modelForm" onSubmit={e=>{e.preventDefault();if(!loading)accept({provider,model:manual?'':model,key,baseUrl})}}>
 {manual?<p className="note">没有 API Key 也能用。先生成提示词，复制到常用的 AI 对话中，再把回答粘贴回来。此模式不会主动调用模型。</p>:<>
 <div className="tips"><p>{help[provider]}</p>
 {provider==='gemini'&&<button className="goto" type="button" onClick={()=>call('studio').catch(e=>fail(e.message))}>前往 Google AI Studio 获取密钥 <ArrowUpRight/></button>}</div>
 {custom&&<label>基础地址（Base URL）<input required id="baseUrl" type="url" autoComplete="off" value={baseUrl} disabled={loading} placeholder="https://api.example.com/v1" onChange={e=>{base(e.target.value);token('');name('');reset()}}/><small>只填发放密钥的平台地址，保留 /v1 等前缀。不要把密钥写进地址。</small></label>}
 {!local&&<label>{custom?'服务商':serviceNames[provider]} API Key<input id="apiKey" disabled={loading} type="password" spellCheck="false" autoComplete="off" value={key} placeholder={kept?'已加密保存 · 留空继续使用':'只粘贴密钥，不用写 Bearer'} onChange={e=>{token(e.target.value);reset()}} required={!kept}/></label>}
 <div className="row between fetch"><small>{local?'查看本机模型':'只查询模型目录，不发送研究材料。'}</small>
 <button id="getModels" type="button" className="line" disabled={loading} onClick={fetchModels}>{loading?<LoaderCircle className="spinSmall"/>:<RefreshCw/>}{loading?'正在获取…':list?'刷新列表':'获取模型列表'}</button></div>
 {error&&<p role="alert" className="error">{error}</p>}
 <div className="modelList">
 <div className="row between"><b>{list?'服务返回 '+list.length+' 个模型':options.length?'模型选择 · 备选项未验证':'模型 ID'}</b>
 {options.length>0&&<button type="button" className="goto" disabled={loading} onClick={()=>{manualId(!free);if(free&&!options.includes(model))name('');filter('')}}>{free?'从列表选择':'手动填写 ID'}</button>}</div>
 {!typed&&options.length>10&&<input type="search" placeholder="搜索，例如 gemini、gpt 或 sonnet" aria-label="搜索模型" value={query} onChange={e=>filter(e.target.value)}/>}
 {typed?<input aria-label="模型 ID" id="modelId" disabled={loading} value={model} required onChange={e=>name(e.target.value)} placeholder="获取列表，或填写服务商给出的模型 ID"/>:
 <select id="modelId" aria-label="选择模型" value={model} disabled={loading} required onChange={e=>name(e.target.value)}><option value="" disabled>{matches.length?'请选择文本对话模型':'没有匹配项'}</option>{values.map(id=><option key={id} value={id}>{id}</option>)}</select>}
 <small>{list?'请选择支持文本回答的模型。能列出不等于有调用权限或余额。':local?'模型需提前安装。':'优先获取列表；平台不提供列表时可手动填写。'}</small>
 </div>
 {!local&&<p className="note"><LockKeyhole/> 密钥由 Windows 加密保存。分析时会把材料和本轮所需的上下文发送至 <b>{warning}</b>，可能产生费用。</p>}
 </>}
 {config.hasKey&&provider!==config.provider&&<small>保存后将移除原服务的密钥。取消或关闭不会改变原设置。</small>}
 <button className="primary full" disabled={loading||(!manual&&noModel)}>保存设置 <Check/></button>
 </form>
}
export default function Config({config,accept}){
 const [provider,choose]=useState(config.provider)
 return <div className="stack chooseProvider">
 <label>密钥来自哪里？<select id="provider" value={provider} onChange={e=>choose(e.target.value)}>{Object.keys(serviceNames).map(v=><option key={v} value={v}>{names[v]}</option>)}</select></label>
 <Models key={provider} provider={provider} config={config} accept={accept}/>
 </div>
}
