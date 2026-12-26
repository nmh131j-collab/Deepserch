const fs=require('fs'),path=require('path'),zip=require('fflate'),es=require('esbuild'),{execFileSync:run}=require('child_process');
const check=process.argv.includes('--check'),wv=path.resolve('../wv'),out=path.resolve(check?'../check':'../release');
fs.mkdirSync(out,{recursive:true});
if(!fs.existsSync(wv+'/lib/net462/Microsoft.Web.WebView2.Core.dll')){
 const url='https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.3405.78/microsoft.web.webview2.1.0.3405.78.nupkg';
 run('curl.exe',['-fsSL',url,'-o','../wv.zip']);
 run('tar.exe',['-tf','../wv.zip']);
 fs.mkdirSync(wv,{recursive:true});run('tar.exe',['-xf','../wv.zip','-C',wv]);
}
const files={},read=fs.readFileSync;
const embed=(name,src)=>files[name]=new Uint8Array(read(src));
const str=(name,s)=>files[name]=zip.strToU8(s);
const opt={bundle:true,minify:true,write:false,format:'esm',target:'chrome130',define:{'process.env.NODE_ENV':'"production"',CHECK:String(check)},legalComments:'inline'};
files['site/main.js']=es.buildSync({...opt,external:['./pdf.min.mjs'],entryPoints:['src/App.jsx']}).outputFiles[0].contents;
embed('site/style.css','src/style.css');embed('site/index.html','src/index.html');
const pdf='node_modules/pdfjs-dist/';
for(const name of ['pdf.min.mjs','pdf.worker.min.mjs'])embed('site/'+name,pdf+'build/'+name);
for(const sub of ['cmaps','standard_fonts'])for(const name of fs.readdirSync(pdf+sub)) embed('site/'+sub+'/'+name,pdf+sub+'/'+name);
const dll=['Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll'];
for(const n of dll)embed(n,wv+'/lib/net462/'+n);
embed('WebView2Loader.dll',wv+'/runtimes/win-x64/native/WebView2Loader.dll');
let notices='';
for(const lib of ['react','react-dom','scheduler','lucide-react','fflate','pdfjs-dist']){
 const dir='node_modules/'+lib+'/';const license=fs.readdirSync(dir).find(n=>/^license/i.test(n));
 notices+='\n\n--- '+lib+' ---\n'+read(dir+license,'utf8');
}
for(const name of ['LICENSE.txt','NOTICE.txt']) notices+='\n\n--- Microsoft WebView2 ---\n'+read(wv+'/'+name,'utf8');
str('Third-party notices.txt',notices);
if(check)for(const n of ['case.docx','case.pdf','case.txt','case.md'])embed('site/'+n,'../'+n);
fs.writeFileSync(out+'/app.zip',zip.zipSync(files,{level:6}));
const W=64,ico=Buffer.alloc(22+40+W*W*4+W*W/8);
ico[2]=1;ico[4]=1;ico[6]=ico[7]=W;ico[10]=1;ico[12]=32;ico.writeUInt32LE(ico.length-22,14);ico[18]=22;
ico[22]=40;ico[26]=W;ico[30]=2*W;ico[34]=1;ico[36]=32;
for(let y=0;y<W;y++)for(let x=0;x<W;x++){
 const u=Math.abs(x-31.5),v=Math.abs(y-31.5);
 if(Math.hypot(Math.max(0,u-17),Math.max(0,v-17))>14)continue;
 let rgb=[22,74,69];for(const [k,c] of [[42,[102,187,165]],[32,[246,250,239]],[22,[221,239,175]]]){
 if(u<21&&Math.abs(y-k)<(21-u)*.49)rgb=c;
 else if(u<21&&Math.abs(y-k)<(21-u)*.49+3)rgb=[22,74,69];
 }
 ico.set([...rgb.slice().reverse(),255],62+((63-y)*W+x)*4);
}
fs.writeFileSync(out+'/app.ico',ico);
const csc=process.env.WINDIR+'/Microsoft.NET/Framework64/v4.0.30319/csc.exe';
run(csc,['/nologo','/target:winexe','/platform:x64','/optimize+','/codepage:65001','/out:'+out+'/Deepserch.exe','/win32icon:'+out+'/app.ico','/res:'+out+'/app.zip,app.zip',...(check?['/define:CHECK']:[]),...['System.Windows.Forms','System.Drawing','System.Net.Http','System.IO.Compression','System.Web.Extensions','System.Security'].map(n=>'/r:'+n+'.dll'),...dll.map(n=>'/r:'+wv+'/lib/net462/'+n),'Host.cs','Models.cs'],{stdio:'inherit'});
console.log('Built',out,fs.statSync(out+'/Deepserch.exe').size);
