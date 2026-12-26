using System;
using System.IO;
using System.IO.Compression;
using System.Text;
using System.Reflection;
using System.Security.Cryptography;
using System.Collections.Generic;
using System.Drawing;
using System.Net;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Map = System.Collections.Generic.Dictionary<string,object>;

[assembly: AssemblyTitle("Deepserch 研究工作台")]
[assembly: AssemblyVersion("1.1.0.0")]
static class Program {
    [DllImport("kernel32.dll",CharSet=CharSet.Unicode)] static extern bool SetDllDirectory(string p);
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    internal static string home=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Deepserch");
    internal static string runtime;
    [STAThread] static void Main(){
#if CHECK
        home=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"check-data");
#endif
        bool first;
        using(var m=new Mutex(true,@"Local\DeepserchDesktop-"+Path.GetFileName(home),out first)){
            if(!first){ MessageBox.Show("Deepserch 已在运行。若正在升级，请保存并关闭旧版，再启动新版。"); return; }
            try{
                ServicePointManager.SecurityProtocol=SecurityProtocolType.Tls12;
                SetProcessDPIAware(); Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                runtime=Path.Combine(home,"runtime");
                Directory.CreateDirectory(runtime);
                using(var z=new ZipArchive(Assembly.GetExecutingAssembly().GetManifestResourceStream("app.zip"))){
                    foreach(var x in z.Entries){
                        var f=Path.GetFullPath(Path.Combine(runtime,x.FullName));
                        if(!f.StartsWith(runtime+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase)) throw new InvalidDataException();
                        Directory.CreateDirectory(Path.GetDirectoryName(f));
                        using(var src=x.Open())using(var dst=File.Create(f))src.CopyTo(dst);
                    }
                }
                SetDllDirectory(runtime);
                AppDomain.CurrentDomain.AssemblyResolve+=(o,e)=>{
                    string name=new AssemblyName(e.Name).Name;
                    if(name!="Microsoft.Web.WebView2.Core" && name!="Microsoft.Web.WebView2.WinForms")return null;
                    return Assembly.LoadFrom(Path.Combine(runtime,name+".dll"));
                };
                Run();
            }catch(Exception e){Fail(e);}
        }
    }
    internal static void Fail(Exception e){
#if CHECK
        File.WriteAllText("failed.txt",e.ToString());
#else
        MessageBox.Show("请确认 Windows 已安装 Microsoft Edge WebView2 运行时，且本地目录可写。\n"+e.Message,"Deepserch");
#endif
    }
    [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
    static void Run(){Application.Run(new Studio());}
}

partial class Studio: Form {
    const string Origin="https://deepserch.example/";
    readonly WebView2 view=new WebView2();
    readonly string store=Path.Combine(Program.home,"notes");
    readonly string settings=Path.Combine(Program.home,"provider.json");
    static readonly UTF8Encoding utf=new UTF8Encoding(false);
    static readonly JavaScriptSerializer json=new JavaScriptSerializer{MaxJsonLength=32000000};
    static readonly Dictionary<string,string> endpoints=new Dictionary<string,string>{
        {"deepseek","https://api.deepseek.com/chat/completions"},
        {"openai","https://api.openai.com/v1/responses"},
        {"gemini","https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"},
        {"custom",""},
        {"claude","https://api.anthropic.com/v1/messages"},
        {"ollama","http://127.0.0.1:11434/api/chat"}};
    string provider="manual",model="",secret="",baseUrl="";
    CancellationTokenSource current;
    bool ready,quitting,waiting;
    async void RequestClose(object sender,FormClosingEventArgs e){
        if(!ready||quitting||e.CloseReason!=CloseReason.UserClosing)return;
        e.Cancel=true;
        if(waiting)return;
        if(current!=null){
            if(MessageBox.Show(this,"正在分析。停止分析并退出？","Deepserch",MessageBoxButtons.YesNo)!=DialogResult.Yes)return;
            if(current!=null)current.Cancel();
        }
        waiting=true;
        try{
            view.CoreWebView2.PostWebMessageAsJson("{\"action\":\"flush\"}");
            await Task.Delay(3500);
            if(waiting&&!quitting&&!IsDisposed){
                waiting=false;
                if(MessageBox.Show(this,"工作台未响应，最近的编辑可能尚未保存。仍要退出？","Deepserch",MessageBoxButtons.YesNo)==DialogResult.Yes){
                    quitting=true;Close();
                }
            }
        }catch{waiting=false;}
    }
    public Studio(){
        Text="Deepserch 1.1  ·  研究重组工作台";
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        var screen=Screen.PrimaryScreen.WorkingArea;
        float scale;using(var g=CreateGraphics())scale=g.DpiX/96f;
        Size=new Size(Math.Min((int)(1400*scale),screen.Width),Math.Min((int)(910*scale),screen.Height));
        MinimumSize=new Size(Math.Min(screen.Width,900),Math.Min(screen.Height,610));
        StartPosition=FormStartPosition.CenterScreen;
        BackColor=Color.FromArgb(246,247,243);
        Controls.Add(view);view.Dock=DockStyle.Fill;view.AllowExternalDrop=false;
        Shown+=Init;
        FormClosing+=RequestClose;
    }
    async void Init(object s,EventArgs e){
        try{
            Directory.CreateDirectory(store);
#if CHECK
            SetConfig(new Map{{"provider","manual"}});
#endif
            if(File.Exists(settings)){
                try{
                    Map cfg=json.Deserialize<Map>(File.ReadAllText(settings));
                    string mode=S(cfg,"provider");
                    if(endpoints.ContainsKey(mode)){
                        baseUrl=Base(mode,cfg);model=S(cfg,"model");secret=S(cfg,"key");provider=mode;
                    }
                }catch{provider="manual";secret="";model="";}
            }
            var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Program.home,"webview"));
            await view.EnsureCoreWebView2Async(env);
            var core=view.CoreWebView2;
            core.Settings.AreDevToolsEnabled=false;core.Settings.IsStatusBarEnabled=false;
            core.Settings.AreBrowserAcceleratorKeysEnabled=false;
            core.Settings.IsPasswordAutosaveEnabled=false;core.Settings.IsGeneralAutofillEnabled=false;
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.SetVirtualHostNameToFolderMapping("deepserch.example",Path.Combine(Program.runtime,"site"),CoreWebView2HostResourceAccessKind.DenyCors);
            core.NavigationStarting+=(a,b)=>{b.Cancel=b.Uri!=Origin+"index.html";};
            core.NewWindowRequested+=(a,b)=>b.Handled=true;
            core.PermissionRequested+=(a,b)=>b.State=CoreWebView2PermissionState.Deny;
            core.WebMessageReceived+=Receive;
            core.Navigate(Origin+"index.html");
        }catch(Exception ex){Program.Fail(ex);Close();}
    }
    static string S(Map m,string k){object v;return m.TryGetValue(k,out v)?v as string??"":"";}
    static void Save(string path,string content){
        var temp=path+"."+Guid.NewGuid().ToString("N")+".tmp";
        File.WriteAllText(temp,content,utf);
        if(File.Exists(path)) File.Replace(temp,path,null);else File.Move(temp,path);
    }
    string Note(string id){
        Guid n;if(!Guid.TryParseExact(id,"D",out n))throw new Exception("研究记录编号不正确。");
        return Path.Combine(store,n.ToString()+".json");
    }
    object Config(){return new{provider,model,baseUrl,hasKey=secret!=""};}
    static string LockKey(string key,string service){
        if(key=="")return "";
        return Convert.ToBase64String(ProtectedData.Protect(utf.GetBytes(key),utf.GetBytes(service),DataProtectionScope.CurrentUser));
    }
    void SetConfig(Map m){
        var mode=S(m,"provider");var name=CleanModel(mode,S(m,"model"));
        if(mode!="manual"&&(!endpoints.ContainsKey(mode)||name.Length<1))throw new Exception("请先选择模型，或手动填写模型 ID。");
        var url=Base(mode,m);
        var enc=LockKey(KeyFor(mode,url,m),Scope(mode,url));
        Save(settings,json.Serialize(new{provider=mode,model=name,key=enc,baseUrl=url}));
        provider=mode;model=name;secret=enc;baseUrl=url;
    }
    void Reply(string id,object value,string error){
        if(!IsDisposed&&!view.IsDisposed)view.CoreWebView2.PostWebMessageAsJson(json.Serialize(new{id,value,error}));
    }
    async void Receive(object s,CoreWebView2WebMessageReceivedEventArgs e){
        if(e.Source!=Origin+"index.html")return;
        string id="";
        try{
            var m=json.Deserialize<Map>(e.WebMessageAsJson);id=S(m,"id");
            object value=true;
            switch(S(m,"action")){
                case "start":
                    var list=new List<object>();int unread=0;
                    foreach(var f in Directory.GetFiles(store,"*.json")){
                        try{var p=json.Deserialize<Map>(File.ReadAllText(f));if(Note(S(p,"id"))!=f)throw new InvalidDataException();
                        list.Add(new{uid=S(p,"id"),title=S(p,"title"),date=S(p,"date")});}catch{unread++;}
                    }
                    value=new{list,config=Config(),unread};ready=true;break;
                case "close":
                    if(waiting&&S(m,"saved")=="yes"){quitting=true;BeginInvoke(new Action(Close));}
                    waiting=false;break;
                case "get":value=json.DeserializeObject(File.ReadAllText(Note(S(m,"uid"))));break;
                case "save":
                    var doc=(Map)m["doc"];Save(Note(S(doc,"id")),json.Serialize(doc));break;
                case "archive":
                    var path=Note(S(m,"uid"));var bin=Path.Combine(Program.home,"archived");
                    Directory.CreateDirectory(bin);
                    if(File.Exists(path))File.Move(path,Path.Combine(bin,Path.GetFileName(path)));break;
                case "config":SetConfig(m);value=Config();break;
                case "models":value=await Models(m);break;
                case "studio":
#if !CHECK
                    System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo("https://aistudio.google.com/apikey"){UseShellExecute=true});
#endif
                    break;
                case "copy":Clipboard.SetText(S(m,"text"));break;
                case "export":
#if CHECK
                    Save(Path.Combine(Program.home,"export.md"),S(m,"text"));
#else
                    using(var d=new SaveFileDialog{FileName="Deepserch-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")+".md",Filter="Markdown 文件|*.md",OverwritePrompt=true}){
                        value=d.ShowDialog(this)==DialogResult.OK;
                        if((bool)value)Save(d.FileName,S(m,"text"));
                    }
#endif
                    break;
                case "cancel":if(current!=null)current.Cancel();break;
                case "run":
                    if(current!=null)throw new Exception("已有分析在进行。");
                    using(var cts=new CancellationTokenSource()){
                        current=cts;
                        try{value=await Analyze(S(m,"system"),S(m,"body"),cts.Token);}
                        finally{current=null;}
                    }break;
#if CHECK
                case "check":File.WriteAllText(Path.Combine(Program.home,"result.txt"),S(m,"text"));BeginInvoke(new Action(Close));return;
#endif
                default:throw new Exception("未知操作。");
            }
            Reply(id,value,"");
        }catch(OperationCanceledException){Reply(id,null,"请求已停止或超时，请检查连接后重试。");}
        catch(HttpRequestException){Reply(id,null,"服务连接失败。请检查网络，或确认 Ollama 已启动。");}
        catch(CryptographicException){Reply(id,null,"无法解密此账户保存的密钥，请重新填写。");}
        catch(Exception ex){Reply(id,null,ex.Message);}
    }
    async Task<string> Analyze(string rules,string body,CancellationToken token){
        if(!endpoints.ContainsKey(provider)||rules.Length==0||body.Length+rules.Length>95000)throw new Exception("请检查模型设置和本轮材料长度。");
        var service=provider;
        var user=new{role="user",content=body};
        var req=new Map{{"model",model},{"stream",false},{"messages",new[]{new{role="system",content=rules},user}}};
        if(service=="claude"){req["system"]=rules;req["messages"]=new[]{user};req["max_tokens"]=4096;}
        else if(service=="openai")req=new Map{{"model",model},{"instructions",rules},{"input",body},{"store",false},{"max_output_tokens",8192}};
        else if(service=="deepseek")req["max_tokens"]=8192;
        else if(service=="ollama")req["options"]=new{num_ctx=32768,num_predict=4096};
        using(var http=Client(service))
        using(var msg=new HttpRequestMessage(HttpMethod.Post,service=="custom"?baseUrl+"/chat/completions":endpoints[service])){
            http.Timeout=TimeSpan.FromMinutes(6);
            http.MaxResponseContentBufferSize=8388608;
            Authenticate(msg,service,KeyFor(service,baseUrl,new Map()));
            msg.Content=new StringContent(json.Serialize(req),utf,"application/json");
            using(var resp=await http.SendAsync(msg,token)){
                int code=(int)resp.StatusCode;
                if(!resp.IsSuccessStatusCode){
                    string detail=code==401||code==403?"请检查密钥及模型授权。":code==429||code==402?"请检查额度或稍后再试。":code==400||code==404?"请检查模型名、接口支持及材料长度。":"服务暂不可用。";
                    throw new Exception("请求失败（"+code+"）。"+detail);
                }
                var response=await resp.Content.ReadAsStringAsync();token.ThrowIfCancellationRequested();
                string result="",stop="";
                try{
                    var r=json.Deserialize<Map>(response);
                    if(service=="openai"){
                        stop=S(r,"status");
                        foreach(Map item in (System.Collections.IList)r["output"]){
                            if(S(item,"type")!="message")continue;
                            foreach(Map part in (System.Collections.IList)item["content"])
                                if(S(part,"type")=="output_text")result+=S(part,"text")+"\n";
                        }
                    }else if(service=="claude"){
                        foreach(Map b in (System.Collections.IList)r["content"])if(S(b,"type")=="text")result+=S(b,"text")+"\n";
                        stop=S(r,"stop_reason");
                    }else if(service=="ollama"){result=S((Map)r["message"],"content");stop=S(r,"done_reason");}
                    else{var choice=(Map)((System.Collections.IList)r["choices"])[0];result=S((Map)choice["message"],"content");stop=S(choice,"finish_reason");}
                }catch{throw new Exception("服务未返回可识别的回答。");}
                if(stop=="length"||stop=="max_tokens"||stop=="incomplete"||stop=="failed")throw new Exception("模型未能完成回答，未替换记录。请缩小材料范围或重试。");
                if(String.IsNullOrWhiteSpace(result))throw new Exception("未返回文字，请重试或换一个模型。");
                return result.Trim();
            }
        }
    }
#if CHECK
    class Simulated:HttpMessageHandler{
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage m,CancellationToken ct){
            bool claude=m.RequestUri.Host=="api.anthropic.com",local=m.RequestUri.IsLoopback;
            bool gem=m.RequestUri.Host=="generativelanguage.googleapis.com",official=m.RequestUri.Host=="api.openai.com";
            if((claude&&(!m.Headers.Contains("x-api-key")||!m.Headers.Contains("anthropic-version")))||
               (!local&&!claude&&(m.Headers.Authorization.Scheme!="Bearer"||m.Headers.Authorization.Parameter!="dummy-test-value")))throw new Exception("Invalid headers");
            if(m.Method==HttpMethod.Get){
                if(m.Content!=null||!m.RequestUri.AbsolutePath.EndsWith(local?"/api/tags":gem?"/v1beta/openai/models":"/models"))throw new Exception("Invalid models URL");
                object data=new{data=new[]{new{id=gem?"models/gemini-check":"example"},new{id="example-2"}}};
                if(local)data=new{models=new[]{new{name="local-model"}}};
                if(official&&m.RequestUri.Query=="")data=new{data=new[]{new{id="first"}},last_id="first",has_more=true};
                return new HttpResponseMessage(HttpStatusCode.OK){Content=new StringContent(json.Serialize(data))};
            }
            var payload=json.Deserialize<Map>(await m.Content.ReadAsStringAsync());
            if(official){
                if(m.RequestUri.AbsolutePath!="/v1/responses"||S(payload,"input")!="test-body"||!false.Equals(payload["store"]))throw new Exception("Invalid responses request");
                return new HttpResponseMessage(HttpStatusCode.OK){Content=new StringContent(json.Serialize(new{status="completed",output=new[]{new{type="message",content=new[]{new{type="output_text",text="openai-ok"}}}}}))};
            }
            var messages=(System.Collections.IList)payload["messages"];
            if((claude&&!payload.ContainsKey("system"))||
               (gem&&m.RequestUri.AbsolutePath!="/v1beta/openai/chat/completions")||
               (m.RequestUri.Host=="gateway.example"&&m.RequestUri.AbsolutePath!="/v1/chat/completions")||
               S((Map)messages[messages.Count-1],"content")!="test-body")throw new Exception("Invalid test request");
            object answer=new{choices=new[]{new{message=new{content="chat-ok"},finish_reason="stop"}}};
            if(claude)answer=new{content=new[]{new{type="text",text="claude-ok"}},stop_reason="end_turn"};
            if(local)answer=new{message=new{content="local-ok"},done_reason="stop"};
            return new HttpResponseMessage(HttpStatusCode.OK){Content=new StringContent(json.Serialize(answer))};
        }
    }
#endif
}
