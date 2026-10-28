import fs from 'node:fs';
import path from 'node:path';
const metadata=JSON.parse(fs.readFileSync('.build/cargo-metadata.json','utf8').replace(/^\uFEFF/,''));
const groups=[];
for(const p of metadata.packages){if(p.name==='board-recall')continue;const root=path.dirname(p.manifest_path);const candidates=fs.readdirSync(root).filter(n=>/^(licen[cs]e|copying|copyright|notice)([._-]|$)/i.test(n));const texts=[];for(const name of candidates){const file=path.join(root,name);if(fs.statSync(file).isFile()){const text=fs.readFileSync(file,'utf8');if(text.length<250000)texts.push({name,text});}}groups.push({name:p.name,version:p.version,license:p.license??'See bundled license',texts});}
for(const name of ['@tauri-apps/api','@tauri-apps/plugin-dialog','@tauri-apps/plugin-fs']){const root=path.join('node_modules',name);const p=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));const texts=[];for(const f of fs.readdirSync(root).filter(n=>/^(license|notice)/i.test(n))){if(fs.statSync(path.join(root,f)).isFile())texts.push({name:f,text:fs.readFileSync(path.join(root,f),'utf8')});}groups.push({name,version:p.version,license:p.license,texts});}
const existing=fs.readFileSync('THIRD_PARTY_NOTICES.md','utf8').split('\n## Dependency appendix')[0];
let out=existing+'\n## Dependency appendix\n\nIncludes build and target-specific dependencies for source completeness.\n';
for(const p of groups.sort((a,b)=>a.name.localeCompare(b.name))){out+=`\n### ${p.name} ${p.version}\n\nLicense expression: ${p.license}\n`;for(const l of p.texts)out+=`\n${l.name}:\n\n~~~~text\n${l.text}\n~~~~\n`;}
fs.writeFileSync('THIRD_PARTY_NOTICES.md',out);
console.log(`Wrote notices for ${groups.length} dependencies without machine paths.`);
