const {writeFileSync:write}=require('fs'),{zipSync,strToU8}=require('fflate')
const objects=[
'<< /Type /Catalog /Pages 2 0 R >>',
'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 400] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
'BT /F1 18 Tf 40 240 Td (Deepserch PDF test) Tj ET\n'
]
objects[4]='<< /Length '+objects[4].length+' >>\nstream\n'+objects[4]+'endstream'
let pdf='%PDF-1.4\n',xref='xref\n0 6\n0000000000 65535 f \n'
for(const [i,o] of objects.entries()){
 xref+=String(pdf.length).padStart(10,'0')+' 00000 n \n'
 pdf+=(i+1)+' 0 obj\n'+o+'\nendobj\n'
}
write('../case.pdf',pdf+xref+'trailer\n<< /Root 1 0 R /Size 6 >>\nstartxref\n'+pdf.length+'\n%%EOF\n')
write('../case.docx',zipSync({'word/document.xml':strToU8('<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Deepserch 研究问题</w:t></w:r></w:p></w:body></w:document>')}))
write('../case.txt','Deepserch 纯文本')
write('../case.md','# Deepserch Markdown')

