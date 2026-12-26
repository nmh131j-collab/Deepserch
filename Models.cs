using System;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Collections;
using System.Collections.Generic;
using System.Security.Cryptography;
using System.Threading.Tasks;
using System.Threading;
using System.Text.RegularExpressions;
using Map = System.Collections.Generic.Dictionary<string,object>;

partial class Studio {
    static string Base(string service,Map args){
        if(service!="custom")return "";
        var raw=S(args,"baseUrl").Trim().TrimEnd('/');
        Uri u;
        if(raw.Length>512||!Uri.TryCreate(raw,UriKind.Absolute,out u)||!u.IsWellFormedOriginalString()
           ||u.Scheme!="https"||u.UserInfo!=""||u.Query!=""||u.Fragment!=""||u.IsLoopback||raw.Contains("@")
           ||raw.Contains("\\")||u.HostNameType!=UriHostNameType.Dns||raw.Contains("%"))
            throw new Exception("请填服务商提供的 HTTPS 基础地址（不含账号、密钥、查询参数）。");
        string root=u.AbsoluteUri.TrimEnd('/');
        foreach(string tail in new[]{"/chat/completions","/models"})
            if(root.EndsWith(tail,StringComparison.OrdinalIgnoreCase))root=root.Substring(0,root.Length-tail.Length);
        return root.TrimEnd('/');
    }
    static string Scope(string service,string url){return service=="custom"?service+"|"+url:service;}
    string KeyFor(string service,string url,Map args){
        if(service=="ollama"||service=="manual")return "";
        var key=S(args,"key").Trim();
        if(key.StartsWith("Bearer ",StringComparison.OrdinalIgnoreCase))key=key.Substring(7).Trim();
        if(key==""){
            if(service!=provider||url!=baseUrl||secret=="")throw new Exception("请填入当前服务商提供的 API Key。");
            key=utf.GetString(ProtectedData.Unprotect(Convert.FromBase64String(secret),utf.GetBytes(Scope(service,url)),DataProtectionScope.CurrentUser));
        }
        if(!Regex.IsMatch(key,@"^[!-~]{1,4096}$"))throw new Exception("密钥内有空白或无效字符。请只粘贴 API Key。");
        return key;
    }
    static string CleanModel(string service,string id){
        id=id.Trim();
        if(service=="gemini"&&id.StartsWith("models/"))id=id.Substring(7);
        if(id.Length>240||Regex.IsMatch(id,@"[\s\x00-\x1F]"))return "";
        return id;
    }
    static void Authenticate(HttpRequestMessage m,string service,string key){
        if(service=="ollama")return;
        if(service=="claude"){
            m.Headers.Add("x-api-key",key);m.Headers.Add("anthropic-version","2023-06-01");
        }else m.Headers.Authorization=new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer",key);
    }
    static HttpClient Client(string service){
#if CHECK
        return new HttpClient(new Simulated());
#else
        return new HttpClient(new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false,UseProxy=service!="ollama"});
#endif
    }
    async Task<List<string>> Models(Map args){
        string service=S(args,"provider"),url=Base(service,args),endpoint;
        switch(service){
            case "gemini":endpoint="https://generativelanguage.googleapis.com/v1beta/openai/models";break;
            case "deepseek":endpoint="https://api.deepseek.com/models";break;
            case "openai":endpoint="https://api.openai.com/v1/models";break;
            case "claude":endpoint="https://api.anthropic.com/v1/models?limit=100";break;
            case "ollama":endpoint="http://127.0.0.1:11434/api/tags";break;
            case "custom":endpoint=url+"/models";break;
            default:throw new Exception("请先选择模型服务。");
        }
        var key=KeyFor(service,url,args);
        var result=new List<string>();
        var seen=new HashSet<string>();
        var next=endpoint;
        using(var h=Client(service))
        using(var clock=new CancellationTokenSource(TimeSpan.FromSeconds(25))){
            h.MaxResponseContentBufferSize=12582912;
            for(int pageNo=0;pageNo<12;pageNo++){
                using(var msg=new HttpRequestMessage(HttpMethod.Get,next)){
                    Authenticate(msg,service,key);
                    using(var res=await h.SendAsync(msg,clock.Token)){
                        if(!res.IsSuccessStatusCode){
                            int code=(int)res.StatusCode;
                            var why=code==401||code==403?"请检查密钥来源和查看模型的权限。":code==429?"请求过多，请稍后再试。":code==404?"服务不支持列出模型，或地址错误。可以手动填写模型 ID。":"请检查服务地址、密钥或手动填写模型 ID。";
                            throw new Exception("获取模型失败（"+code+"）。"+why);
                        }
                        var raw=await res.Content.ReadAsStringAsync();
                        Map obj=null;
                        try{
                            obj=json.Deserialize<Map>(raw);
                            var local=service=="ollama";
                            foreach(Map row in (IList)obj[local?"models":"data"]){
                                var id=CleanModel(service,S(row,local?"name":"id"));
                                if(id!=""&&seen.Add(id))result.Add(id);
                            }
                        }catch{throw new Exception("未识别到模型列表。请核对服务地址，或改为手填模型 ID。");}
                        if(!obj.ContainsKey("has_more")||!true.Equals(obj["has_more"])||S(obj,"last_id")=="")break;
                        string cursor=Uri.EscapeDataString(S(obj,"last_id"));
                        string more=endpoint+(service=="claude"?"&after_id=":"?after=")+cursor;
                        if(more==next)break;
                        next=more;
                    }
                }
            }
        }
        if(result.Count==0)throw new Exception(service=="ollama"?"Ollama 未返回已安装的模型。":"服务未列出模型，请核对账号权限，或手动填写模型 ID。");
        return result;
    }
}
