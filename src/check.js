import {readFile,call,makeRun} from './local'
import {PRINCIPLES} from './research'
const delay=t=>new Promise(resolve=>setTimeout(resolve,t))
const $=s=>document.querySelector(s)
const check=(v,s)=>{if(!v)throw Error(s)}
async function click(s){
 for(let i=0;i<80&&!$(s);i++)await delay(60)
 check($(s)&&!$(s).disabled,'missing or disabled '+s)
 $(s).click();await delay(120)
}
async function enter(sel,text){
 const el=$(sel)
 Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,text)
 el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));await delay(90)
}
export async function test(){
 const tests=[]
 try{
  await delay(700)
  for(const type of ['txt','md','docx','pdf']){
   const n='case.'+type
   const blob=await(await fetch(n)).blob()
   const text=await readFile(new File([blob],n))
   check(text.includes('Deepserch'),'parse '+n+' '+text)
   tests.push('import '+type+': '+text.slice(0,50))
  }
  await click('#demo')
  check($('#material').value.includes('社区协商'),'demo')
  tests.push('demo')
  await click('#analyze')
  check($('dialog pre').textContent.includes(PRINCIPLES)&&$('dialog pre').textContent.includes('[M006]'),'prompt')
  await enter('#reply','观测值 [M002]');await click('#finish')
  check($('.result').textContent.includes('观测值'),'first round');tests.push('manual analysis')
  await click('.meta button:last-child');await enter('.result.edit','编辑过的判断')
  await click('.meta button:last-child')
  await enter('#feedback','请保留反例')
  await click('#revise')
  check($('dialog pre').textContent.includes('编辑过的判断')&&$('dialog pre').textContent.includes('[R001] 请保留反例'),'revision')
  await enter('#reply','第二轮回答');await click('#finish')
  tests.push('revision')
  await click('#export');await click('#new');await click('.recent button')
  check($('.result').textContent.includes('第二轮回答'),'reopen');tests.push('history')
  const {list}=await call('start'),doc=await call('get',{uid:list[0].uid})
  check(doc.runs.length===2&&doc.runs[0].output==='观测值 [M002]'&&doc.runs[0].draft==='编辑过的判断','saved draft')
  for(const s of ['.rules','.mode','button[title="使用说明"]','.inspect']){
   await click(s);check($('dialog[open]'),'open '+s);await click('.dlgTitle button')
  }
  await click('.mode');await enter('#provider','gemini')
  check($('#modelId').options.length>=3&&$('#apiKey').type==='password','preset model choices')
  await enter('#apiKey','dummy-test-value');await click('#getModels')
  check($('#modelId').options[1].value==='gemini-check','Google model mapping')
  await enter('#modelId','gemini-check');await click('.modelForm .primary')
  check($('.mode').textContent.includes('gemini-check'),'Google model saved')
  await click('.mode')
  check($('#apiKey').value==='','secret not reloaded in page')
  await click('#getModels');check($('#modelId').value==='gemini-check','reuse current credential')
  await enter('#provider','custom');await enter('#baseUrl','https://gateway.example/v1')
  check($('#apiKey').value===''&&$('#apiKey').required,'no transfer of credential')
  await click('.dlgTitle button')
  tests.push('Gemini UI, live-list mapping, credential reuse and isolation')
  const conf=await call('config',{provider:'deepseek',model:'unit-test',key:'dummy-test-value'})
  check(conf.hasKey&&!conf.key,'DPAPI')
  for(const provider of ['deepseek','claude','openai','ollama','gemini','custom']){
    const params={provider,model:'example',key:'Bearer dummy-test-value',baseUrl:'https://gateway.example/v1/chat/completions'}
    const models=await call('models',params)
    check(models.length===(provider==='openai'?3:provider==='ollama'?1:2),'list '+provider)
    await call('config',params)
    const answer=await call('run',{system:'test-rules',body:'test-body'})
    check(answer===({claude:'claude-ok',ollama:'local-ok',openai:'openai-ok'}[provider]||'chat-ok'),'mock '+provider)
    tests.push(provider+' list and analysis mock')
  }
  for(const baseUrl of ['https://other.example/v1','http://gateway.example/v1','https://gateway.example/v1?key=abc']){
    let denied=false
    try{await call('models',{provider:'custom',baseUrl})}catch{denied=true}
    check(denied,'different base must not inherit saved key')
  }
  await call('config',{provider:'manual',key:'',model:''})
  tests.push('settings, edit, source, help')
  let rejected=false;try{makeRun({...doc,text:'a'.repeat(38001)},conf)}catch{rejected=true}
  check(rejected,'length limit')
  const bad=[...document.querySelectorAll('button, .bar, .leftBottom, .feedback,article,main')].filter(x=>x.scrollWidth>x.clientWidth+4).map(x=>x.className)
  tests.push('width '+innerWidth+' height '+innerHeight+' overflow '+bad.join(','))
  tests.push('PASS')
 }catch(e){tests.push('FAIL '+e.message+' '+e.stack+' '+document.body.innerText.slice(-400))}
 await call('check',{text:tests.join('\n')})
}
