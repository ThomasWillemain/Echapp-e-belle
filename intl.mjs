import {readFile as readTranslationFile} from 'node:fs/promises';
import {createHash as digestTranslation} from 'node:crypto';
const supported=['fr','en','es','it','pt','de','ru','ar','zh-Hans'];
const labels=['Français','English','Español','Italiano','Português','Deutsch','Русский','العربية','简体中文'];
const notice=['','Automatic translation for information. Consult the French original before making a commitment.','Traducción automática informativa. Consulta el original francés antes de comprometerte.','Traduzione automatica informativa. Consulta il testo francese prima di assumere impegni.','Tradução automática informativa. Consulte o original francês antes de assumir compromissos.','Automatische Übersetzung zur Orientierung. Bitte vor einer verbindlichen Erklärung das französische Original lesen.','Машинный перевод для справки. Прежде чем брать на себя обязательства, ознакомьтесь с французским оригиналом.','ترجمة آلية للاطلاع فقط. راجع النص الفرنسي الأصلي قبل الالتزام.','机器翻译仅供参考。作出承诺前请查阅法语原文。'];
let dictionary;
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export async function legalLanguage(html,requested){
 let index=Math.max(0,supported.indexOf(requested));
 if(index){
  try{dictionary??=JSON.parse(await readTranslationFile(new URL('./legal-text.json',import.meta.url),'utf8'))}catch{index=0}
 }
 const lang=supported[index];
 const nav='<div dir="ltr" style="margin:12px auto;max-width:900px;display:flex;flex-wrap:wrap;gap:6px;padding:0 12px">'+supported.map((code,i)=>'<a style="border-radius:16px;padding:5px 10px;font:14px system-ui;background:'+(i===index?'#163c46;color:white':'#eef5f1;color:#163c46')+'" lang="'+code+'" hreflang="'+code+'" href="?lang='+code+'"'+(i===index?' aria-current="page"':'')+'>'+labels[i]+'</a>').join('')+'</div>';
 const privacy=html.includes('<h1>Politique de confidentialité</h1>')?'<p style="font-size:15px">'+["Les annonces et les messages sont traduits automatiquement sur le serveur du site, sans envoi du texte à un service de traduction externe. Les traductions des messages ne sont pas conservées. Vous pouvez afficher le texte original.","Listings and messages are translated automatically on our server. No text is sent to external translation services. Message translations are not saved. You can view the original.","Los anuncios y mensajes se traducen automáticamente en nuestro servidor sin enviar el texto a servicios externos de traducción. No se guardan las traducciones de mensajes. Puedes consultar el original.","Annunci e messaggi sono tradotti automaticamente sul nostro server senza inviare il testo a servizi di traduzione esterni. Le traduzioni dei messaggi non vengono salvate. Puoi visualizzare l’originale.","Os anúncios e as mensagens são traduzidos automaticamente no nosso servidor, sem envio do texto a serviços externos de tradução. Não guardamos as traduções das mensagens. Pode consultar o original.","Inserate und Nachrichten werden automatisch auf unserem Server übersetzt. Texte werden nicht an externe Übersetzungsdienste gesendet. Nachrichtenübersetzungen werden nicht gespeichert. Das Original bleibt einsehbar.","Объявления и сообщения автоматически переводятся на нашем сервере. Текст не передаётся сторонним сервисам перевода. Переводы сообщений не сохраняются. Можно посмотреть оригинал.","تُترجم الإعلانات والرسائل تلقائيًا على خادم الموقع دون إرسال النص إلى خدمات ترجمة خارجية. لا نحتفظ بترجمات الرسائل. يمكنك عرض النص الأصلي.","房源和消息由本站服务器自动翻译。原文不会发送给外部翻译服务。消息译文不会保存，您可以查看原文。"][index]+'</p>':'';
 if(!index)return html.replace('</main>',privacy+'</main>').replace('<body>','<body>'+nav);
 function tr(raw){
  const key=raw.trim().replaceAll('&amp;','&').replaceAll('&#39;',"'").replaceAll('&nbsp;',' ');
  if(!key)return raw;
  if(key.includes('entrepreneur individuel (EI)')){
   const names=['','Sole trader under the French micro-enterprise scheme, trading as','Empresario individual en el régimen francés de microempresa, nombre comercial','Imprenditore individuale in regime francese di microimpresa, nome commerciale','Empresário em nome individual no regime francês de microempresa, nome comercial','Einzelunternehmer im französischen Kleinstunternehmerregime, Handelsname','Индивидуальный предприниматель в режиме французского микропредприятия, торговое наименование','رائد أعمال فردي يخضع لنظام المنشآت الصغيرة الفرنسي ويعمل بالاسم التجاري','法国微型企业制度下的个体经营者，商号为'];
   const note=['','To contact the publisher, report content or ask about the service, use the','Para contactar con el editor, denunciar contenido o solicitar información, utiliza el','Per contattare l’editore, segnalare contenuti o chiedere informazioni, usa il','Para contactar o editor, denunciar conteúdo ou pedir informações, utilize o','Für Kontakt, Meldungen oder Informationen nutzen Sie das','Для связи, жалобы или получения информации используйте','للاتصال بالناشر أو الإبلاغ عن محتوى أو طلب معلومات، استخدم','如需联系发布者、举报或咨询，请使用'];
   let value=raw.replace('entrepreneur individuel (EI) sous le régime de la micro-entreprise, exerce sous le nom commercial',names[index]).replace('Pour contacter l’éditeur, signaler un contenu ou obtenir des informations sur le service, utilisez le',note[index]);
   const terms=['SIRET du siège','Adresse professionnelle','Téléphone','Directeur de la publication'];
   const localized=['','Head office SIRET|Business address|Phone|Publication director','SIRET de la sede|Dirección profesional|Teléfono|Director de publicación','SIRET sede|Indirizzo professionale|Telefono|Direttore della pubblicazione','SIRET da sede|Endereço profissional|Telefone|Diretor de publicação','SIRET des Firmensitzes|Geschäftsanschrift|Telefon|Verantwortlicher Herausgeber','SIRET головного офиса|Деловой адрес|Телефон|Ответственный за публикацию','رقم SIRET للمقر|العنوان المهني|الهاتف|مدير النشر','总部 SIRET|营业地址|电话|出版负责人'][index].split('|');
   terms.forEach((s,i)=>{value=value.replace(s,localized[i])});return value;
  }
  const row=dictionary[digestTranslation('sha256').update(key).digest('hex')];
  return row?.[index-1]?raw.replace(raw.trim(),()=>esc(row[index-1])):raw;
 }
 const [head,body]=html.split('<body>');
 const banner='<aside style="max-width:820px;margin:12px auto;padding:14px;background:#fff2d6;color:#423720;font:15px/1.5 system-ui">'+notice[index]+' <a style="color:inherit;text-decoration:underline" lang="fr" href="?lang=fr" target="_blank" rel="noopener">Original français ↗</a></aside>';
 const localized=body.split(/(<[^>]*>)/g).map((part,i)=>i%2?part.replace(/href="(\/(?:mentions-legales|cgu|confidentialite|contact|retractation|fonctionnement))"/g,'href="$1?lang='+lang+'"'):tr(part)).join('');
 return head.replace('lang="fr"','lang="'+lang+'" dir="'+(lang==='ar'?'rtl':'ltr')+'"').replace(/<title>(.*?) \|/,(m,t)=>'<title>'+tr(t)+' |')+'<body>'+nav+banner+localized.replace('</main>',privacy+'</main>');
}
