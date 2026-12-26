const fs=require('fs'),run=require('child_process').execFileSync
const exe=require('path').resolve('../check/Deepserch.exe'),time=Date.now()
run(exe,[],{timeout:30000,windowsHide:true,cwd:'../check'})
const result='../check/check-data/result.txt'
if(fs.statSync(result).mtimeMs<time)throw Error('Missing new result')
const text=fs.readFileSync(result,'utf8')
console.log(text)
if(!text.includes('PASS'))process.exitCode=1
const md=fs.readFileSync('../check/check-data/export.md','utf8')
for(const s of ['第 1 轮','第 2 轮','观测值 [M002]','编辑过的判断','第二轮回答'])if(!md.includes(s))throw Error('Export: '+s)
