'use strict';
const fs=require('node:fs'),path=require('node:path');
const map=require('../plugin-src/bridge/montage-map.json'),qa=require('../plugin-src/bridge/verified.json'),view=require('../plugin-src/bridge/view.cjs');
const tools=view.decorate(require('../plugin-src/bridge/catalog.json').tools.concat(view.extraTools()),qa,map);
const label=Object.fromEntries(Object.entries(view.statusLabels).map(([key,pair])=>[key,pair[0]]));
const labels={historic:'إشارة سابقة فقط',failed:'فشل سابق','partial-failed':'تغيير جزئي وفشل التحقق','local-only':'محلي قديم',sweep:'مسح سابق',inconclusive:'غير حاسم','other-engine':'مسح بمحرك مختلف',conflict:'نتائج متعارضة','no-record':'بلا سجل في الملفين',error:'رفض الطلب',simulation:'محاكاة','needs-input':'نقص مدخلات','dry-run':'معاينة فقط'};
const lines=['# خريطة تشغيل أدوات anyheroes Pro Max','',`تاريخ الأدلة: ${qa.checkedOn} · ${tools.length} اسمًا. [طريقة التدقيق والقيود والمراجع](TOOL_AUDIT.ar.md).`,'','**كيف تقرأ الصف؟** الحالة تخص نطاق الدليل فقط. التاريخ يصف السجلين القديمين لا آخر نتيجة. الحقول المذكورة إلزامية في المستوى الأول وليست طلبًا جاهزًا؛ افحص العقد الحالي للشروط والبدائل والمصفوفات المتداخلة قبل أي تنفيذ. لا تنسخ أسماء الملفات أو المعرّفات من مشروع آخر.','', '## التراكات',''];
for(const [k,v] of Object.entries(map.timelineTracks))lines.push(`- **${k}**: ${v}`);
lines.push('- **الترجمة الأصلية** مسار ترجمة منفصل وليست جرافيك V3. اختر تراك فيديو فارغًا لكل طبقة إضافية.','','## القواعد','');
for (const [k,r] of Object.entries(map.rules))lines.push(`- **${k}**: ${r.ar} (${r.source})`);
const row=(...cells)=>lines.push('| '+cells.map(x=>String(x).replace(/\|/g,'\\|').replace(/[\r\n]+/g,' ')).join(' | ')+' |');
lines.push('','## الـ38 خارج القائمة السابقة','','الجدول التالي فهرس فرعي لنفس الأدوات. لا تشمل القائمة كل ما يحتاج إعادة اختبار.','');
for(const [id,title] of Object.entries(label)){
 const subset=tools.filter(t=>!t.run.listedBefore&&t.status===id);if(subset.length)lines.push(`- **${title} (${subset.length})**: ${subset.map(t=>'`'+t.name+'`').join('، ')}`);
}
for (const s of map.stages){
 const members=tools.filter(t=>t.stage===s.id).sort((a,b)=>a.name.localeCompare(b.name,'en'));
 lines.push('',`## ${s.ar} (${members.length})`,'',s.goalAr,'','| الأداة والمحرك | النطاق والتراك | الحالة / السجل السابق | الغرض والمدخلات | قبل التنفيذ أو البديل | دليل النتيجة |','|---|---|---|---|---|---|');
 for(const t of members){const r=t.run;
  if(!label[t.status]||!labels[r.history]||!t.name||!r.contractHash)throw Error('Missing evidence fields '+t.name);
  row('`'+t.name+'` · '+r.engine,[t.track,...t.rules].join(' · '),label[t.status]+' / '+labels[r.history],t.description+' '+view.contractText(r),[r.reason,r.gate==='blocked'?'':r.before].filter(Boolean).join(' '),r.check+(t.proof?' ✓ '+t.proof.observed:''));
 }
}
const out=path.join(__dirname,'../docs/MONTAGE_TOOL_MAP.ar.md'),text=lines.join('\n')+'\n';
if(process.argv.includes('--check')){if(fs.readFileSync(out,'utf8').replace(/\r\n/g,'\n')!==text)throw Error('Regenerate tool guide');}else fs.writeFileSync(out,text);
console.log('Tool reference:',tools.length,'entries;',tools.filter(t=>t.proof).length,'scoped observations');
