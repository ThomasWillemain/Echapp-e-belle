let currentUser = null;
let csrfToken = null;
let currentSubscription = 'inactive';

let listingCache = [];
let filter = 'Tous';
const esc = (value = '') => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (csrfToken && options.method && options.method !== 'GET') headers['X-CSRF-Token'] = csrfToken;
  const response = await fetch(path, { ...options, headers, credentials: 'same-origin' });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error || 'Une erreur est survenue.');
    error.code = payload.code;
    error.status = response.status;
    throw error;
  }
  if (payload.csrf) csrfToken = payload.csrf;
  return payload;
}
const post = (path, data) => api(path, { method: 'POST', body: JSON.stringify(data) });

function stays() { return listingCache; }
const regionNames = new Map();
function regionLabel(code,lang=localStorage.getItem('echappeebelle_locale')||'fr'){
 if(!code)return '';
 if(!regionNames.has(lang))regionNames.set(lang,new Intl.DisplayNames([lang],{type:'region'}));
 return regionNames.get(lang).of(code);
}
function displayPlace(s){
 if(!s.country)return s.place;
 const suffix=', '+regionLabel(s.country,'fr');
 const town=s.place.endsWith(suffix)?s.place.slice(0,-suffix.length):s.place;
 return town+', '+regionLabel(s.country);
}
function countryOptions(){
 const lang=localStorage.getItem('echappeebelle_locale')||'fr';
 return 'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO GA GB GD GE GG GH GI GL GM GN GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MP MR MS MT MU MV MW MX MY MZ NA NE NF NG NI NL NO NP NR NU NZ OM PA PE PG PH PK PL PN PR PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WS YE ZA ZM ZW'.split(' ').map(code=>[code,regionLabel(code)]).sort((a,b)=>a[1].localeCompare(b[1],lang)).map(([code,label])=>'<option value="'+code+'">'+esc(label)+'</option>').join('');
}
function foldSearch(s){return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')}
function render() {
  const query = document.getElementById('searchPlace')?.value?.trim().toLocaleLowerCase() || '';
  const guestCount=document.getElementById('searchGuests')?.selectedIndex||0;
  const items = stays().filter(s => (!guestCount||s.capacity>=guestCount)&& (filter === 'Tous' || s.type === filter) &&
    (!query || foldSearch([s.place,s.title,s.type,...['fr','en','es','it','pt','de','ru','ar'].map(lang=>regionLabel(s.country,lang))].join(' ')).includes(foldSearch(query))));
  const grid = document.getElementById('stayGrid');
  if (!items.length) {
    grid.innerHTML = stays().length?'<div class="empty">Aucun logement ne correspond à ces critères. Essayez une autre recherche.</div>':'<div class="empty">Aucune annonce publiée pour le moment. <a href="/sejours">Préparer mon séjour</a> ou <a href="/devenir-hote">proposer mon logement</a>.</div>';
    grid.style.gridTemplateColumns = '1fr';
    return;
  }
  grid.style.gridTemplateColumns = '';
  grid.innerHTML = items.map(s => `<article class="stay" data-listing-id="${esc(s.id)}"><div class="stay-photo"><img src="${esc(imageUrl(s.img))}" alt="${esc(s.title)}"><span class="tag">${esc(s.tag || s.type)}</span></div><div class="stay-info"><div class="stay-title"><strong>${esc(s.title)}</strong><span class="rating">★ ${esc(s.rating || 'Nouveau')}${s.reviews ? ` <span style="color:#87918b">(${s.reviews})</span>` : ''}</span></div><div class="stay-sub">${esc(displayPlace(s))} · ${esc(s.type)}</div><div class="stay-sub">${esc(s.hostType)} · ${Number(s.capacity)} pers. ${s.registration?' · N° '+esc(s.registration):''}</div><div class="stay-price"><b>${Number(s.price).toFixed(2)} €</b> / nuit</div><button class="textbutton" style="padding:8px 0 0" onclick="openStay('${esc(s.id)}')">Découvrir & réserver&nbsp; →</button></div></article>`).join('');
}
function imageUrl(image) { return /^data:image\/(?:png|jpeg|webp);base64,/i.test(image) ? image : '/illustrations/5.jpg'; }
function filterType(type, button) { filter = type; document.querySelectorAll('.chip').forEach(x => x.classList.remove('active')); button?.classList.add('active'); render(); }
function searchStays() { if(document.getElementById('searchDate').value||document.getElementById('searchGuests').selectedIndex)toast('Vos préférences seront reprises dans la demande. Vérifiez la capacité avec l’hôte.'); render(); document.getElementById('sejours').scrollIntoView({ behavior: 'smooth' }); }
function clearSearch() { document.getElementById('searchPlace').value = ''; document.getElementById('searchDate').value = ''; document.getElementById('searchGuests').value = ''; filterType('Tous', document.querySelector('.chip')); }
function toast(message) { const el = document.getElementById('toast'); el.textContent = message; el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 3200); }
function modal(html, wide = false) { document.getElementById('modal').className = 'modal' + (wide ? ' wide' : ''); document.getElementById('modal').innerHTML = html; document.getElementById('modalBack').classList.add('show'); document.querySelectorAll('#modal input[type=date]').forEach(x => x.min = new Date().toISOString().slice(0, 10)); }
let continueHost=false;
function closeModal() { continueHost=false; document.getElementById('modalBack').classList.remove('show'); }
function supportBadge(on) {
  const button=document.getElementById('messagesBtn');
  button.style.boxShadow=on?'0 0 0 2px #087970':'';
  button.title=on?'Nouveau message de l’assistance':'';
  document.getElementById('supportDot')?.remove();
  if(on){const dot=document.createElement('span');dot.id='supportDot';dot.textContent=' ●';dot.setAttribute('aria-label',button.title);button.after(dot)}
}
function updateNav() {
  supportBadge(false);
  if(currentUser){
    const uid=currentUser.id;
    api('/api/support/latest').then(({seq})=>{
      if(seq&&currentUser?.id===uid&&Number(sessionStorage.getItem('support-seen-'+uid)||0)<seq){
        supportBadge(true);toast('Vous avez un message de l’assistance dans Messages.');
      }
    }).catch(()=>{});
  }
  const account = document.getElementById('accountBtn'); account.textContent = currentUser ? 'Déconnexion' : 'Connexion'; account.onclick = currentUser ? logout : () => openAuth(false);
  ['messagesBtn', 'bookingsBtn'].forEach(id => document.getElementById(id).hidden = !currentUser);
}
async function logout() { closeModal();document.getElementById('modal').replaceChildren();try { await post('/api/auth/logout', {}); } catch {} currentUser = null; csrfToken = null; currentSubscription = 'inactive'; updateNav(); toast('Vous êtes déconnecté·e.'); }
function openAuth(register = false) {
  modal(`<button class="close" onclick="closeModal()">×</button><div class="eyebrow">Bienvenue chez Échappée belle</div><h2>Votre prochaine parenthèse.</h2><p class="hint">Un compte sécurisé pour retrouver vos séjours et échanger avec vos hôtes.</p><div class="tabs"><button class="tab ${register ? '' : 'active'}" id="loginTab" onclick="authMode(false)">Connexion</button><button class="tab ${register ? 'active' : ''}" id="registerTab" onclick="authMode(true)">Créer un compte</button></div><div id="authFields"></div>`);
  authMode(register);
}
function authMode(register) {
  register = register === true;
  document.getElementById('loginTab')?.classList.toggle('active', !register); document.getElementById('registerTab')?.classList.toggle('active', register);
  document.getElementById('authFields').innerHTML = `<form method="post" id="accountForm">${register ? '<div class="field"><label>Votre prénom</label><input name="name" autocomplete="given-name" required minlength="2" placeholder="Camille"></div>' : ''}<div class="field"><label>Adresse e-mail</label><input name="email" type="email" autocomplete="email" required placeholder="vous@exemple.fr"></div><div class="field"><label>Code de connexion</label><input name="password" type="password" autocomplete="${register ? 'new-password' : 'current-password'}" required minlength="${register ? 12 : 1}" placeholder="${register ? 'Au moins 12 caractères' : 'Votre code'}"></div>${register ? '<div class="notice">Choisissez au moins 12 caractères. Seule une empreinte de votre code est conservée. Prenium Studio utilise Turso pour gérer votre compte et Gmail pour les confirmations. Consultez les informations sur les garanties et vos droits avant de vous inscrire. <a href="/confidentialite" target="_blank" rel="noopener">Données personnelles</a></div><label style="display:block;margin:12px 0;font-size:14px"><input type="checkbox" name="terms" value="2026-12-27.4" required> J’accepte les <a href="/cgu" target="_blank" rel="noopener">CGU</a>.</label>' : ''}<button class="solid full">${register ? 'Créer mon compte' : 'Connexion'}&nbsp; →</button></form>`;
  document.getElementById('accountForm').addEventListener('submit', event => authSubmit(event, register));
}
async function authSubmit(event, register) {
  event.preventDefault(); const data = Object.fromEntries(new FormData(event.target));
  try { const result = await post(register ? '/api/auth/register' : '/api/auth/login', data); currentUser = result.user; currentSubscription = result.subscription; csrfToken = result.csrf; const me=await api('/api/me');updateNav(); const resume=continueHost;closeModal(); await refreshListings(); if(resume){openHost();return}toast(`Bienvenue${currentUser.name ? ' ' + currentUser.name : ''} !`); }
  catch (error) { toast(error.message); }
}
function requireUser() { if (currentUser) return true; openAuth(); toast('Connectez-vous pour continuer.'); return false; }
async function refreshListings() { try { listingCache = (await api('/api/listings')).listings; render(); } catch (error) { toast(error.message); } }
function openStay(id) {
  const s = stays().find(x => x.id === id); if (!s) return;
  const photos = Array.isArray(s.images) && s.images.length ? s.images : [s.img];
  modal(`<button class="close" onclick="closeModal()">×</button><img src="${esc(imageUrl(photos[0]))}" alt="${esc(s.title)}" style="width:100%;height:220px;object-fit:cover;border-radius:10px;margin-bottom:18px"><div class="eyebrow">${esc(s.type)} · ★ ${esc(s.rating || 'Nouveau')}</div><h2 data-detail-id="${esc(s.id)}">${esc(s.title)}</h2><p class="hint">${esc(displayPlace(s))} · proposé par ${esc(s.owner || 'un hôte Échappée belle')} · ${esc(s.hostType)} · ${Number(s.capacity)} personnes maximum</p><p class="notice" style="overflow-wrap:anywhere">${s.registration?'Enregistrement n° '+esc(s.registration)+'<br>':''}${s.hostType==='Professionnel'?esc(s.professional):'Ce logement est proposé par un particulier. Les protections propres aux contrats avec un professionnel ne s’appliquent pas à cette location.'}</p><p style="font-size:13px;line-height:1.7;color:#627068" data-listing-description>${esc(s.desc)}</p>${photos.length > 1 ? `<div class="photo-strip">${photos.slice(1).map(img => `<img src="${esc(imageUrl(img))}" alt="Photo supplémentaire de ${esc(s.title)}" style="width:72px;height:60px;object-fit:cover;border-radius:8px">`).join('')}</div>` : ''}<form onsubmit="bookStay(event,'${esc(s.id)}')"><div class="formgrid"><div class="field"><label>Arrivée</label><input type="date" name="start" required></div><div class="field"><label>Départ</label><input type="date" name="end" required></div></div><div class="field"><label>Voyageurs</label><select name="guests"><option value="2">2 voyageurs</option><option value="1">1 voyageur</option><option value="3">3 voyageurs</option><option value="4">4 voyageurs</option>${Array.from({length:12},(_,i)=>`<option value="${i+5}">${i+5} voyageurs</option>`).join("")}</select></div><div class="notice">Paiement sur place à l’arrivée ou par carte ou PayPal après confirmation si le bouton est disponible dans Mes voyages. Demande gratuite sans engagement et contrat écrit avant confirmation. Ne payez rien avant confirmation. ${s.depositPct?'Acompte facultatif de '+Number(s.depositPct)+' % par carte si disponible au moins 24 h avant le jour d’arrivée. Solde à régler manuellement avant l’arrivée.':''} <a href="#" onclick="openLegal();return false">Voir les conditions</a>.</div><button class="solid full">Demander ce séjour · ${Number(s.price).toFixed(2)} € / nuit</button></form><button class="outline full" style="margin-top:10px" onclick="messageHost('${esc(s.id)}')">Écrire à l’hôte</button>`);
  const date=document.getElementById('searchDate').value, count=document.getElementById('searchGuests').selectedIndex;
  document.querySelector('#modal [name="start"]').value=date;
  const selector=document.querySelector('#modal [name="guests"]');
  for(const opt of Array.from(selector.options))if(Number(opt.value)>s.capacity)opt.remove();
  selector.value=String(Math.min(count||2,s.capacity));
}
async function bookStay(event, id) {
  event.preventDefault(); if (!requireUser()) return;
  const form = Object.fromEntries(new FormData(event.target));
  const nights=(Date.parse(form.end)-Date.parse(form.start))/86400000;
  if(!Number.isInteger(nights)||nights<1||nights>90)return toast('Choisissez un séjour de 1 à 90 nuits.');
  const price=stays().find(item=>item.id===id)?.price;
  if(!price||!confirm('Du '+form.start+' au '+form.end+' · '+form.guests+' voyageur(s) · '+nights+' nuit(s) · Total '+(nights*price).toFixed(2)+' €. Envoyer une demande sans engagement, sans débit immédiat ?'))return;
  try { const result = await post('/api/bookings', { direct:true, listingId: id, start: form.start, end: form.end, guests: Number(form.guests) }); await openBookings(); toast(result.message); }
  catch (error) { toast(error.message); if (error.code === 'SUBSCRIPTION_REQUIRED') showSubscription(); }
}
function merchantSetup(countries){
 const lang=localStorage.getItem('echappeebelle_locale')||'fr';
 const choices=countries.map(code=>[code,regionLabel(code,lang)]).sort((a,b)=>a[1].localeCompare(b[1],lang));
 return (choices.length?'<div class="field"><label>Pays d’établissement du propriétaire<select id="merchantCountry" required><option value="">Choisir</option>'+choices.map(([code,label])=>'<option value="'+esc(code)+'">'+esc(label)+'</option>').join('')+'</select></label></div><p class="hint">Indiquez le pays de votre activité, même si le logement est ailleurs. Stripe vérifie votre éligibilité. Le paiement sur place reste possible.</p>':'')+'<button class="outline" onclick="cardHost()">Recevoir les paiements par carte avec Stripe</button>';
}
async function cardHost(){
 const field=document.getElementById('merchantCountry');
 if(field&&!field.reportValidity())return;
 const country=field?.value;
 if(country&&!confirm(regionLabel(country)+' — Confirmez votre pays d’établissement. Ce choix ne pourra plus être modifié ici.'))return;
 if(!confirm('Configurer votre compte vendeur Stripe pour recevoir directement les paiements par carte ? Stripe vérifie votre identité et applique ses frais de transaction. Le paiement sur place reste possible.'))return;
 try{const r=await post('/api/card/host',{consent:true,country});if(r.url)location.assign(r.url);else await openBookings('host')}catch(e){toast(e.message)}
}
const splitLabels=[
 ['Tout payer par carte','Pay in full by card','Pagar todo con tarjeta','Paga tutto con carta','Pagar tudo com cartão','Gesamtbetrag per Karte','Оплатить картой полностью','دفع المبلغ كاملاً بالبطاقة','银行卡全额付款'],
 ['Verser l’acompte','Pay deposit','Pagar anticipo','Versa acconto','Pagar sinal','Anzahlung leisten','Внести предоплату','دفع المقدّم','支付预付款'],
 ['Payer le solde','Pay balance','Pagar saldo','Paga il saldo','Pagar saldo','Restbetrag zahlen','Оплатить остаток','دفع الرصيد','支付余款'],
 ['Acompte reçu','Deposit paid','Anticipo pagado','Acconto versato','Sinal pago','Anzahlung bezahlt','Предоплата внесена','تم دفع المقدّم','已付预付款'],
 ['Acompte facultatif','Optional deposit','Anticipo opcional','Acconto facoltativo','Sinal opcional','Optionale Anzahlung','Предоплата по желанию','دفعة مقدمة اختيارية','可选预付款'],
 ['Solde','Balance','Saldo','Saldo','Saldo','Restbetrag','Остаток','المبلغ المتبقي','余款'],
 ['avant','before','antes de','entro','antes de','vor','до','قبل','截止'],
 ['Aucun prélèvement automatique.','No automatic charge.','Sin cobro automático.','Nessun addebito automatico.','Sem débito automático.','Keine automatische Abbuchung.','Без автосписания.','لا يوجد خصم تلقائي.','不会自动扣款。'],
 ['Acompte par carte','Card deposit','Anticipo con tarjeta','Acconto con carta','Sinal com cartão','Anzahlung per Karte','Предоплата картой','دفعة مقدمة بالبطاقة','银行卡预付款'],
 ['désactivé','off','desactivado','disattivato','desativado','aus','отключено','معطل','已关闭'],
 ['Appliquer aux nouvelles demandes','Apply to new requests','Aplicar a nuevas solicitudes','Applica alle nuove richieste','Aplicar a novos pedidos','Für neue Anfragen übernehmen','Применить к новым заявкам','تطبيق على الطلبات الجديدة','应用于新请求'],
 ['Paiement intégral sur place possible selon le contrat.','Full payment on arrival is available by agreement.','Pago íntegro a la llegada según contrato.','Pagamento totale in loco secondo il contratto.','Pagamento integral à chegada conforme o contrato.','Vollzahlung vor Ort nach Vereinbarung.','Полная оплата при заезде по договору.','يمكن الدفع بالكامل عند الوصول حسب الاتفاق.','可按协议到店全额付款。']
];
function splitText(i){return splitLabels[i][['fr','en','es','it','pt','de','ru','ar','zh-Hans'].indexOf(document.documentElement.lang)]||splitLabels[i][0]}
async function saveDeposit(event,id){
 event.preventDefault();
 const form=event.currentTarget,pct=Number(form.pct.value);
 try{
  await post('/api/listings/deposit',{id,pct});
  await refreshListings();await dashboardTab('host');
  toast(pct?'Acompte proposé pour les nouvelles demandes.':'Acompte désactivé pour les nouvelles demandes.');
 }catch(e){toast(e.message)}
}
function depositSettings(s,data){
 if(s.status==='removed')return '';
 const pct=Number(s.depositPct||0);
 if(!pct&&!(data.cardReady&&data.cardLinked))return '<small>Reliez Stripe Connect pour proposer un acompte.</small>';
 return `<details style="margin:12px 0"><summary style="cursor:pointer"><strong>${splitText(8)} · ${pct?pct+' %':splitText(9)}</strong></summary>
 <form onsubmit="saveDeposit(event,'${esc(s.id)}')"><div class="field"><label>Part du séjour à régler à la confirmation (%)<input type="number" name="pct" min="0" max="50" step="1" required value="${pct}"></label></div>
 <small>0 pour désactiver, ou 10 à 50 %. Le voyageur règle lui-même le solde avant l’arrivée. Précisez les deux versements et les conditions d’annulation dans le contrat. Le paiement intégral par carte ou sur place reste possible.</small>
 <button class="outline" type="submit">${splitText(10)}</button></form></details>`;
}
async function cardPay(id,cents,stop=false,step='full'){
 const action=step==='deposit'?'Verser un acompte de ':step==='balance'?'Régler le solde de ':'Régler la totalité de ';
 if(!confirm(stop?'Fermer cette session Stripe et vérifier le paiement ?':action+(cents/100).toFixed(2)+' € au propriétaire sur Stripe ? Vérifiez votre contrat et ses conditions d’annulation.'))return;
 try{const r=await post('/api/card/stay',{id,cents,stop,step});if(r.url)location.assign(r.url);else await openBookings()}catch(e){toast(e.message)}
}
function stayPay(b,data,guest){
 const total=Number(b.total_cents),part=Number(b.deposit_cents||0),balance=total-part;
 const money=n=>(n/100).toFixed(2)+' €';
 const start=Date.parse(b.starts_on+'T00:00:00Z'),left=start-Date.now();
 const deadline=new Date(start-86400000).toLocaleDateString('fr-FR',{timeZone:'UTC'});
 const due=splitText(5)+' · '+money(balance)+' · '+splitText(6)+' '+deadline+' 23:28 UTC. '+splitText(7);
 const button=(step,label,stop=false)=>{
   const amount=step==='deposit'?part:step==='balance'?balance:total;
   return `<button class="${stop?'outline':'solid'}" onclick="cardPay('${esc(b.id)}',${amount},${stop},'${step}')">${label}${stop?'':' · '+money(amount)}</button>`;
 };
 if(b.refund_cents)return '<small>Remboursement demandé · '+money(b.refund_cents)+'</small>';
 if(b.refunding)return '<small>Remboursement en cours. Aucun nouveau paiement. L’hôte peut reprendre l’annulation.</small>';
 if(b.paid)return '<small>Payé en ligne · '+money(total)+(b.deposit_paid?' (acompte et solde)':'')+' · aucun second règlement</small>';
 if(b.processing){
   const step=b.card_step||'full';
   return '<small>Paiement en cours de vérification. Ne payez pas une seconde fois.</small>'+(b.card&&guest?button(step,'Reprendre sur Stripe')+button(step,'Fermer le paiement par carte',true):'');
 }
 const ready=guest&&data.cardReady&&b.card_ok&&left>0;
 if(b.status==='cancelled')return '';
 if(b.deposit_paid)return '<small><b>'+splitText(3)+' · '+money(part)+'</b></small><small>'+due+'</small>'+(ready&&left>1920000?button('balance',splitText(2)):left<=1920000?'<small>Échéance dépassée. Convenez par écrit du règlement du seul solde.</small>':guest?'<small>Paiement indisponible. Contactez l’hôte.</small>':'');
 const split=part&&left>=86400000?'<small>'+splitText(4)+' · '+Number(b.deposit_pct)+' % · '+money(part)+'. '+due+'</small>':'';
 if(b.status!=='confirmed')return b.status==='pending'?split:'';
 const card=ready?button('full',splitText(0))+(split?button('deposit',splitText(1)):''):'';
 const paypal=guest&&data.paypalReady&&b.can_pay&&left>0?`<button class="solid" onclick="payStay('${esc(b.id)}',${total})">Payer ${money(total)} via PayPal</button>`:'';
 return '<small>'+splitText(11)+'</small>'+split+card+paypal;
}
async function linkSeller(){
 if(!confirm('Autoriser le partage des informations nécessaires avec PayPal pour relier votre compte vendeur, recevoir les paiements et gérer les remboursements ?'))return;
 try{location.assign((await post('/api/paypal/onboarding',{consent:true})).actionUrl)}catch(e){toast(e.message)}
}
async function payStay(id,cents){
 if(!confirm('Payer le propriétaire via PayPal en une fois pour '+(cents/100).toFixed(2)+' € ? Vérifiez votre contrat et ses conditions d’annulation. Le paiement sur place reste possible si vous annulez avant validation.'))return;
 try{location.assign((await post('/api/paypal/order',{id,cents})).url)}catch(e){toast(e.message)}
}
function privacyPanel(){
 modal(`<button class="close" onclick="closeModal()">×</button><h2>Mes données</h2><p>Votre export JSON contient votre profil, vos annonces et photos, séjours, messages envoyés, avis, abonnements et historique récent des confirmations. Gardez ce fichier en lieu sûr.</p><form onsubmit="privacySubmit(event)"><div class="field"><label>Votre démarche<select name="action"><option value="export">Télécharger mes données</option><option>Accès</option><option>Rectification</option><option>Effacement</option><option>Limitation</option><option>Opposition</option><option>Portabilité</option></select></label></div><div class="field"><label>Précisions pour une demande (facultatif)<textarea name="detail" maxlength="1800"></textarea></label></div><div class="field"><label>Confirmez votre mot de passe<input type="password" name="password" autocomplete="current-password" required></label></div><p>Les demandes sont examinées par l’équipe. Une demande d’effacement ne résilie pas votre abonnement. <a href="/confidentialite" target="_blank" rel="noopener">Vos droits</a></p><button class="solid full">Valider ma démarche</button><p role="status"></p></form>`,true);
}
async function privacySubmit(e){
 e.preventDefault();const f=e.target,d=Object.fromEntries(new FormData(f)),label=f.querySelector('[role=status]');f.password.value='';f.querySelector('button').disabled=true;
 try{const r=await post('/api/privacy',d);
 if(d.action==='export'){
 const url=URL.createObjectURL(new Blob([JSON.stringify(r,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='echappee-belle-mes-donnees.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);label.textContent='Téléchargement lancé.';
 }else label.textContent='Demande reçue le '+new Date(r.date).toLocaleString('fr-FR')+' · référence '+r.ref+'. Réponse sous un mois, sauf prolongation motivée.';
 }catch(err){label.textContent=err.message}finally{f.querySelector('button').disabled=false}
}
async function openBookings(tab = 'trips') {
  if (!requireUser()) return;
  modal(`<button class="close" onclick="closeModal()">×</button><div class="eyebrow">Échappée belle</div><h2>Tableau de bord</h2><div class="tabs"><button class="tab" onclick="dashboardTab('trips')">Mes voyages</button><button class="tab" onclick="dashboardTab('host')">Mes logements</button><button class="tab" onclick="showSubscription()">Abonnement</button><button class="tab" onclick="privacyPanel()">Mes données</button></div><div id="dashContent"><div class="empty">Chargement…</div></div>`, true);
  await dashboardTab(tab);
}
async function dashboardTab(mode) {
  const el = document.getElementById('dashContent'); if (!el) return;
  try {
    const data = await api('/api/dashboard'); currentSubscription = data.subscription;
    if (mode === 'trips') {
      const mine = data.bookings.filter(b => b.guest_id === currentUser.id);
      const today=new Date().toISOString().slice(0,10);
      el.innerHTML = mine.length ? mine.map(b => `<div class="dash-item"><div><strong>${esc(b.listing_title)}</strong><small>${esc(b.place)} · ${esc(b.starts_on)} → ${esc(b.ends_on)} · ${(b.total_cents / 100).toFixed(2)} €</small><small>${esc(statusLabel(b.status))}</small>${stayPay(b,data,true)}</div><span class="badge">${esc(statusLabel(b.status))}</span><button class="outline" onclick="messageHost('${esc(b.listing_id)}')">Écrire à l’hôte</button>${['confirmed','pending'].includes(b.status) ? `<button class="outline" onclick="cancelBooking('${esc(b.id)}')">Annuler</button>` : ''}${b.status==='confirmed'&&b.ends_on<today?`<button class="outline" onclick="reviewBooking('${esc(b.id)}')">Noter</button>`:''}</div>`).join('') : '<div class="empty">Aucun séjour réservé pour le moment.</div>';
      return;
    }
    const owned = data.bookings.filter(b => b.owner_id === currentUser.id);
    el.innerHTML = `<div class="notice"><b>Abonnement propriétaire : ${esc(statusLabel(data.subscription))}</b><br>Un abonnement actif est nécessaire pour publier et maintenir vos annonces visibles.</div>${data.paypalReady?(data.sellerLinked?'<p>Compte vendeur PayPal connecté</p>':'<button class="outline" onclick="linkSeller()">Activer PayPal en complément du paiement sur place</button>'):'<p>Paiement sur place disponible. Pour proposer la carte bancaire, activez votre abonnement puis reliez votre compte Stripe Connect.</p>'}${data.cardReady&&data.subscription==='active'?(data.cardLinked?'<p>Paiement par carte activé avec Stripe</p>':merchantSetup(data.merchantCountries||[])):''}<h3>Vos annonces</h3>${data.listings.length ? data.listings.map(s => `<div class="dash-item"><div><strong>${esc(s.title)}</strong><small>${esc(displayPlace(s))} · ${Number(s.price).toFixed(2)} € / nuit</small>${depositSettings(s,data)}${s.annual?`<button class="outline" onclick="editAnnual('${esc(s.id)}')">Actualiser les nuitées</button>`:''}</div><span class="badge">${esc(({pending:'À valider',hidden:'Masquée',removed:'Retirée',active:data.subscription==='active'?'En ligne':'Abonnement requis'})[s.status]||'À vérifier')}</span></div>`).join('') : '<div class="empty">Aucun logement publié.</div>'}<h3>Réservations reçues</h3>${owned.length ? owned.map(b => `<div class="dash-item"><div><strong>${esc(b.listing_title)}</strong><small>${esc(b.guest_name)} · ${b.guests} pers. · ${(b.total_cents/100).toFixed(2)} € · ${esc(b.starts_on)} → ${esc(b.ends_on)}</small><small>${esc(statusLabel(b.status))}</small>${stayPay(b,data,false)}</div><button class="outline" onclick="openMessages({listingId:'${esc(b.listing_id)}',guestId:'${esc(b.guest_id)}'})">Écrire au voyageur</button>${b.status==='pending'?`<button class="solid" onclick="agreeStay('${esc(b.id)}')">Confirmer le séjour</button>`:''}${['confirmed','pending'].includes(b.status) ? `<button class="outline" onclick="cancelBooking('${esc(b.id)}')">Annuler</button>` : ''}</div>`).join('') : '<div class="empty">Aucune réservation reçue.</div>'}<h3>Vos avis</h3>${data.reviews.length ? data.reviews.map(r => `<div class="dash-item"><div>★ ${r.rating} · ${esc(r.body)}</div></div>`).join('') : '<div class="empty">Aucun avis pour le moment.</div>'}<button class="solid" onclick="openHost()">Ajouter un logement</button>`;
  } catch (error) { el.innerHTML = `<div class="empty">${esc(error.message)}</div>`; }
}
function statusLabel(status) { return ({ active: 'Actif', pending: 'En attente de l’hôte', confirmed: 'Confirmée', cancelled: 'Annulée', inactive: 'Inactif', suspended: 'Suspendu', past_due: 'Paiement à régulariser', expired: 'Expiré' })[status] || status; }
async function cancelBooking(id) {
  if (!confirm('Annuler cette demande ou ce séjour ? Une annulation par l’hôte avant l’arrivée entraîne le remboursement de tous les versements en ligne, acompte compris.')) return;
  try { const result = await post(`/api/bookings/${encodeURIComponent(id)}/cancel`, {}); toast(result.message||'Annulation enregistrée.'); await openBookings(); }
  catch (error) { toast(error.message); }
}
async function showSubscription() {
  if (!requireUser()) return;
  try { const me = await api('/api/me'); currentSubscription = me.subscription;  } catch {}
  modal(`<button class="close" onclick="closeModal()">×</button><h2>Abonnement propriétaire</h2>${cardCountryGuide()}<p class="hint">10 € par mois. Renouvellement mensuel automatique. Résiliation en fin de période depuis cet espace. Toute annonce est soumise à validation. <a href="/cgu" target="_blank" rel="noopener">Conditions et rétractation</a> · <a href="/confidentialite" target="_blank" rel="noopener">Confidentialité</a></p>${currentSubscription === 'active' ? '<div class="notice">Votre abonnement est actif. Vos annonces sont éligibles à la publication.</div><button class="outline full" onclick="cancelSubscription()">Résilier mon abonnement</button>' : `<div class="notice"><span>Statut</span> · <span>${esc(statusLabel(currentSubscription))}</span><br><span>Stripe confirme le premier paiement avant activation.</span></div><button class="solid full" onclick="startSubscription()">Souscrire à 10 € / mois</button>`}`);
}
async function startSubscription() {
  try { const result = await post('/api/subscriptions', {}); if (result.approvalUrl) window.location.assign(result.approvalUrl); else { currentSubscription = result.active ? 'active' : currentSubscription; showSubscription(); } }
  catch (error) { toast(error.message); }
}
async function cancelSubscription(){
 modal(`<h2>Résilier mon abonnement</h2><p>Abonnement propriétaire · 10 € par mois · Stripe</p><p>Le renouvellement s’arrête à la fin de la période payée. Vos annonces seront masquées à cette date. Vos engagements envers les voyageurs restent applicables.</p><button class="solid full" onclick="finishEnd(this)">Notifier la résiliation</button><button class="outline full" onclick="showSubscription()">Retour</button>`);
}
async function finishEnd(btn){
 btn.disabled=true;
 try{const r=await post('/api/subscriptions/cancel',{});modal('<h2>Résiliation</h2><p>'+esc(r.message)+'</p><button class="solid full" onclick="closeModal()">Fermer</button>');}
 catch(error){btn.disabled=false;toast(error.message)}
}
async function agreeStay(id){
 if(!confirm('Un contrat écrit a-t-il été conclu avec le voyageur, prix, éventuel acompte, date du solde et annulation inclus ? Confirmer le séjour avec règlement sur place ou en ligne si disponible ?'))return;
 try{await post('/api/bookings/confirm',{id,agreed:true});await openBookings('host');toast('Séjour confirmé');}catch(e){toast(e.message)}
}
function annualFields(){
 const y=Number(new Intl.DateTimeFormat('fr',{year:'numeric',timeZone:'Europe/Paris'}).format(new Date()));
 return `<input type="hidden" name="year" value="${y}"><div class="field"><label>Plafond annuel vérifié auprès de la mairie (90 à 120 jours)<input required type="number" min="90" max="120" name="cap"></label></div><p class="hint">Comptez les nuits louées ou réservées ailleurs, y compris en direct. Saisissez 0 si aucune. Actualisez ces chiffres après chaque changement.</p>${[y,y+1].map((n,i)=>`<div class="field"><label>Nuitées hors plateforme en ${n}<input required type="number" min="0" max="366" name="${i?'nextOutside':'outside'}"></label></div>`).join('')}`;
}
function editAnnual(id){
 modal(`<h2>Actualiser les nuitées</h2><form onsubmit="saveAnnual(event,'${id}')">${annualFields()}<label><input required type="checkbox"> Je certifie ces données sur l’honneur. Un nouveau plafond, une nouvelle année ou une baisse des nuits déclarées impose une nouvelle validation de l’annonce.</label><button class="solid full">Enregistrer</button></form><button class="outline full" onclick="openBookings('host')">Retour</button>`);
}
async function saveAnnual(e,id){
 e.preventDefault();try{const r=await post('/api/listings/annual',{id,...Object.fromEntries(new FormData(e.target)),attestation:true});await openBookings('host');toast(r.message)}catch(err){toast(err.message)}
}
function toggleDeclaration(f){
 const french=f.category.value==='Meublé en France',pro=f.hostType.value==='Professionnel';
 const abroad=f.category.value==='Hébergement hors de France';
 f.country.closest('.field').hidden=f.country.disabled=!abroad;
 f.country.required=abroad;
 f.residence.required=f.registration.required=french;
 f.residence.closest('.field').hidden=!french;
 const group=f.querySelector('[data-annual]'),show=french&&f.residence.value==='Oui';
 if(show&&!group.childElementCount)group.innerHTML=annualFields();
 group.hidden=group.disabled=!show;
 f.professional.required=pro;
 f.professional.closest('.field').hidden=!pro;
}
function cardCountryGuide(){
 const lang=localStorage.getItem('echappeebelle_locale')||'fr';
 const copy=[
 [
  "Pays proposés pour recevoir les paiements par carte",
  "Pays d’activité du propriétaire, indépendamment du logement. Stripe doit valider le compte et les virements. Sinon, prévoyez le paiement sur place. Les prix sont en euros."
 ],
 [
  "Countries listed for accepting card payments",
  "Use the country where you operate, regardless of the property location. Stripe must approve the account and payouts. Otherwise arrange payment on arrival. Prices are in euros."
 ],
 [
  "Países disponibles para cobrar con tarjeta",
  "Cuenta el país donde ejerces tu actividad, independientemente del alojamiento. Stripe debe aprobar la cuenta y las transferencias. En caso contrario, acuerda el pago a la llegada. Precios en euros."
 ],
 [
  "Paesi elencati per ricevere pagamenti con carta",
  "Conta il paese della tua attività, indipendentemente da dove si trova la struttura. Stripe deve approvare il conto e i bonifici. Altrimenti concorda il pagamento in loco. Prezzi in euro."
 ],
 [
  "Países disponíveis para receber pagamentos por cartão",
  "Conta o país da sua atividade, independentemente do alojamento. A Stripe tem de aprovar a conta e as transferências. Caso contrário, combine o pagamento à chegada. Preços em euros."
 ],
 [
  "Länder für den Empfang von Kartenzahlungen",
  "Maßgeblich ist dein Geschäftsland, unabhängig vom Standort der Unterkunft. Stripe muss Konto und Auszahlungen freigeben. Andernfalls vereinbare die Zahlung vor Ort. Preise in Euro."
 ],
 [
  "Страны для приёма платежей по карте",
  "Важна страна ведения деятельности, а не адрес жилья. Stripe должен одобрить счёт и выплаты. Иначе договоритесь об оплате при заезде. Цены указаны в евро."
 ],
 [
  "البلدان المدرجة لتلقّي المدفوعات بالبطاقة",
  "العبرة ببلد نشاط المالك بصرف النظر عن موقع العقار. يجب أن توافق Stripe على الحساب والتحويلات، وإلا فاتفقوا على الدفع عند الوصول. الأسعار باليورو."
 ]
];
 const [title,note]=copy[['fr','en','es','it','pt','de','ru','ar'].indexOf(lang)]||copy[0];
 // Informational only. The server independently checks country, account and payout status.
 const labels='AE AT AU BE BG BR CA CH CY CZ DE DK EE ES FI FR GB GI GR HK HR HU IE IN IT JP LI LT LU LV MT MX MY NL NO NZ PL PT RO SE SG SI SK TH US'.split(' ').map(c=>regionLabel(c,lang)).sort((a,b)=>a.localeCompare(b,lang));
 return '<details class="notice" dir="auto"><summary style="cursor:pointer">'+esc(title)+' ('+labels.length+')</summary><p>'+esc(note)+'</p><p>'+esc(labels.join(lang==='ar'?'، ':', '))+'</p></details>';
}
function openHost() {
  if(!currentUser){continueHost=true;openAuth();return;}
  if(currentSubscription!=='active'){
    modal(`<button class="close" onclick="closeModal()">×</button><h2>Publier mon logement</h2><p>Préparez gratuitement votre texte avant de souscrire. Pour transmettre votre annonce à l’équipe, un abonnement actif de 10 € par mois est nécessaire.</p><p>Renouvellement automatique, résiliation en ligne en fin de période payée. La validation de votre annonce reste nécessaire.</p>${cardCountryGuide()}<button class="solid full" onclick="showSubscription()">Voir l’abonnement à 10 € / mois</button><p><a href="/devenir-hote#draft">Rédiger mon texte gratuitement</a></p>`);return;
  }
  modal(`<button class="close" onclick="closeModal()">×</button><div class="eyebrow">Bienvenue parmi les hôtes</div><h2>Faites découvrir votre lieu.</h2><p class="hint">Le tarif propriétaire est de 10 € par mois. Vérifiez le renouvellement indiqué sur Stripe avant le paiement.</p><div class="notice">Vos voyageurs peuvent payer sur place ou, après confirmation, par carte bancaire si vous avez activé Stripe Connect. Convenez des conditions par contrat écrit avant de confirmer.</div>${cardCountryGuide()}<form onsubmit="submitListing(event)"><div class="formgrid"><div class="field"><label>Nom du logement</label><input name="title" required maxlength="100" placeholder="Le refuge des pins"></div><div class="field"><label>Ville ou région</label><input name="place" required maxlength="120" placeholder="Annecy, Lisbonne, Kyoto…"></div></div><div class="formgrid"><div class="field"><label>Type de séjour</label><select name="type"><option>Montagne</option><option>Bord de mer</option><option>Campagne</option><option>Île</option></select></div><div class="field"><label>Prix par nuit (€)</label><input name="price" type="number" min="1" max="10000" step="1" required placeholder="120"></div></div><div class="formgrid"><div class="field"><label>Statut du loueur<select name="hostType" required onchange="toggleDeclaration(this.form)"><option value="">Choisir</option><option value="Particulier">Particulier</option><option value="Professionnel">Professionnel</option></select></label></div><div class="field"><label>Capacité maximale<input name="capacity" type="number" min="1" max="16" required></label></div></div><div class="field" hidden><label>Informations professionnelles publiques<textarea name="professional" minlength="15" maxlength="600" placeholder="Identité, siège, e-mail, téléphone, immatriculation, médiateur et conditions applicables"></textarea></label></div><div class="field"><label>Catégorie du logement<select name="category" required onchange="toggleDeclaration(this.form)"><option value="">Choisir</option><option value="Meublé en France">Meublé de tourisme en France</option><option value="Autre hébergement en France">Autre hébergement en France</option><option value="Hébergement hors de France">Hébergement hors de France</option></select></label></div><div class="field" hidden><label>Pays du logement<select disabled name="country"><option value="">Choisir</option>${countryOptions()}</select></label></div><div class="field" hidden><label>Votre résidence principale ?<select name="residence" onchange="toggleDeclaration(this.form)"><option value="">Choisir</option><option value="Oui">Oui</option><option value="Non">Non</option></select></label></div><div class="field"><label>Numéro de déclaration public, obligatoire pour les meublés en France<input name="registration" maxlength="80" placeholder="13 caractères pour un meublé en France"></label></div><fieldset data-annual hidden disabled style="border:0;padding:0"></fieldset><div class="field"><label>Photos du logement</label><input name="photos" type="file" accept="image/*" multiple><small style="color:var(--muted);font-size:11px">Choisissez jusqu’à 3 photos.</small></div><div class="field"><label>Décrivez votre logement</label><textarea name="description" required minlength="20" maxlength="5000" placeholder="Parlez de l’espace, du quartier, des petits plus…"></textarea></div><label style="display:flex;gap:8px;font-size:12px;margin:10px 0 15px"><input type="checkbox" name="attestation" value="2026-12-27.4" required> <span>Je déclare sur l’honneur avoir effectué les déclarations et obtenu les autorisations préalables requises, notamment pour le changement d’usage. Je confirme l’exactitude des informations fournies et accepte les <a href="/cgu" target="_blank" rel="noopener">CGU</a>. <a href="/confidentialite" target="_blank" rel="noopener">Données publiques et privées</a></span></label><button class="solid full">Soumettre mon annonce&nbsp; →</button></form>` , true);
}

function compressPhoto(file) { return new Promise((resolve, reject) => { const reader = new FileReader(); reader.onerror = reject; reader.onload = () => { const image = new Image(); image.onerror = reject; image.onload = () => { const scale = Math.min(1, 1100 / image.width); const canvas = document.createElement('canvas'); canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale); canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height); resolve(canvas.toDataURL('image/jpeg', 0.72)); }; image.src = reader.result; }; reader.readAsDataURL(file); }); }
async function submitListing(event) {
  event.preventDefault(); if (!requireUser()) return;
  const data = Object.fromEntries(new FormData(event.target)); const files = [...event.target.elements.photos.files].slice(0, 3);
  try {
    const images = []; for (const file of files) images.push(await compressPhoto(file));
    await post('/api/listings', { hostType:data.hostType,professional:data.professional,category:data.category,capacity:Number(data.capacity),year:data.year,cap:data.cap,outside:data.outside,nextOutside:data.nextOutside,registration:data.registration,residence:data.residence,attestation:data.attestation,title: data.title, place: data.place, country:data.country, type: data.type, price: Number(data.price), description: data.description, images });
    closeModal(); await refreshListings(); toast('Annonce envoyée. Elle sera visible après validation et avec un abonnement actif.');
  } catch (error) { toast(error.message); if (error.code === 'SUBSCRIPTION_REQUIRED') showSubscription(); }
}
function messageHost(listingId) { if (!requireUser()) return; openMessages({ listingId, guestId: currentUser.id }); }
async function openSupport(before=0,quote='') {
  if(!requireUser())return;
  const account=currentUser.id;
  modal('<button class="close" onclick="closeModal()">×</button><div class="eyebrow">Échappée belle</div><h2>Assistance</h2><p class="hint">Seuls vous et l’administration du site voyez ce fil. Ne transmettez aucun mot de passe ni donnée bancaire. Les messages sont conservés dans votre espace.</p><div id="supportArea">Chargement…</div>',true);
  const area=document.getElementById('supportArea');
  try {
    const d=await api('/api/support?before='+before);
    if(!area.isConnected||currentUser?.id!==account)return;
    if(!before&&d.items.length){
      supportBadge(false);
      try{sessionStorage.setItem('support-seen-'+account,String(d.items.at(-1).seq))}catch{}
    }
    area.innerHTML='<button class="textbutton" onclick="openMessages()">← Messagerie</button> · <button class="textbutton" onclick="openSupport()">Actualiser</button>'+
      (d.older?' · <button class="textbutton" id="olderSupport">Messages précédents</button>':'')+
      '<div class="msg-thread" style="max-height:38vh;overflow:auto" id="supportList"></div>';
    if(d.older)area.querySelector('#olderSupport').onclick=()=>openSupport(d.items[0].seq);
    const list=area.querySelector('#supportList');
    if(!d.items.length)list.textContent='Écrivez votre premier message à l’administration.';
    for(const entry of d.items){
      const bubble=document.createElement('div');bubble.className=entry.staff?'bubble':'bubble mine';
      bubble.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere';
      bubble.textContent=(entry.staff?'Assistance Échappée belle':'Vous')+' · '+new Date(entry.created_at).toLocaleString()+'\n'+entry.body;
      list.append(bubble);
    }
    list.scrollTop=list.scrollHeight;
    if(before)return;
    const field=document.createElement('textarea');field.rows=4;field.maxLength=4000;
    field.placeholder='Votre message à l’assistance';field.value=quote;field.style.width='100%';
    const send=document.createElement('button');send.className='solid';send.textContent='Envoyer à l’assistance';
    area.append(field,send);
    send.onclick=async()=>{
      if(!field.value.trim())return;
      send.disabled=true;field.readOnly=true;
      try{await post('/api/support',{message:field.value});if(area.isConnected&&currentUser?.id===account)await openSupport()}
      catch(e){toast(e.message);send.disabled=false;field.readOnly=false}
    };
  }catch(e){area.textContent=e.message}
}
async function openMessages(picked) {
  if (!requireUser()) return;
  modal(`<button class="close" onclick="closeModal()">×</button><div class="eyebrow">Votre espace</div><h2>Messagerie</h2><p class="hint">Échangez au sujet de vos séjours avec vos hôtes et voyageurs.</p><button class="solid" onclick="openSupport()">Contacter l’assistance · Mes réponses</button><p class="hint">Pour partager un message avec l’administration, choisissez Transmettre, puis vérifiez le texte avant l’envoi.</p><div id="messagesContent" class="empty">Chargement…</div>`, true);
  try {
    const { messages } = await api('/api/messages');
    const threads = new Map(); for (const m of messages) { const key = `${m.listing_id}:${m.guest_id}`; if (!threads.has(key)) threads.set(key, []); threads.get(key).push(m); }
    const selectedKey = picked ? `${picked.listingId}:${picked.guestId}` : threads.keys().next().value;
    if (picked && !threads.has(selectedKey)) threads.set(selectedKey, []);
    const content = document.getElementById('messagesContent'); if (!content) return;
    if (!threads.size) { content.innerHTML = '<div class="empty">Aucune conversation. Contactez un hôte depuis une annonce.</div>'; return; }
    const active = threads.get(selectedKey); const first = active[0]; const listingId = picked?.listingId || first.listing_id; const guestId = picked?.guestId || first.guest_id;
    const tabs=threads.size>1?`<div class="tabs">${[...threads.entries()].map(([key,items])=>{const message=items[0];const itemListing=listingCache.find(x=>x.id===(message?.listing_id||key.split(':')[0]));return `<button class="tab ${key===selectedKey?'active':''}" onclick="openMessages({listingId:'${esc(message?.listing_id||key.split(':')[0])}',guestId:'${esc(message?.guest_id||key.split(':')[1])}'})">${esc(itemListing?.title||message?.listing_title||'Conversation')}</button>`}).join('')}</div>`:'';
    content.className = ''; content.innerHTML = `${tabs}<div class="msg-thread" id="msgThread">${active.map(m => `<div data-message-id="${esc(m.id)}" class="bubble ${m.sender_id === currentUser.id ? 'mine' : ''}">${esc(m.body)}</div>`).join('')}</div><form class="msg-send" onsubmit="sendMessage(event,'${esc(listingId)}','${esc(guestId)}')"><input name="text" placeholder="Votre message…" maxlength="3000" required><button class="solid">Envoyer</button></form>`;
    const tools=document.createElement('div');
    tools.style.marginTop='12px';
    const select=document.createElement('select');select.setAttribute('aria-label','Message à transmettre');
    for(const [i,m] of active.entries())select.add(new Option((m.sender_id===currentUser.id?'Vous':'Autre participant')+' · '+m.body.slice(0,55),String(i)));
    select.style.maxWidth='100%';
    if(active.length){
      select.selectedIndex=active.length-1;
      const forward=document.createElement('button');forward.className='textbutton';forward.textContent='Transmettre à l’assistance…';
      forward.onclick=()=>{const m=active[select.selectedIndex];openSupport(0,'Message transmis · '+(m.listing_title||'Séjour').slice(0,120)+' · '+new Date(m.created_at).toLocaleString()+'\n« '+m.body+' »\n\n')};
      tools.append(select,forward);content.append(tools);
    }
    const thread = document.getElementById('msgThread'); if (thread) thread.scrollTop = thread.scrollHeight;
  } catch (error) { const content = document.getElementById('messagesContent'); if (content) content.textContent = error.message; }
}
async function sendMessage(event, listingId, guestId) { event.preventDefault(); const text = new FormData(event.target).get('text'); try { await post('/api/messages', { listingId, guestId, text }); openMessages({ listingId, guestId }); } catch (error) { toast(error.message); } }
function reviewBooking(id) {
  modal(`<button class="close" onclick="closeModal()">×</button><h2>Comment était votre séjour&nbsp;?</h2><p class="hint">Votre avis sera lié à une réservation confirmée.</p><form onsubmit="submitReview(event,'${esc(id)}')"><div class="field"><label>Votre note</label><select name="rating"><option value="5">★★★★★ · Excellent</option><option value="4">★★★★ · Très bien</option><option value="3">★★★ · Bien</option><option value="2">★★ · Décevant</option><option value="1">★ · Mauvais</option></select></div><div class="field"><label>Votre commentaire</label><textarea name="text" required minlength="8" maxlength="2000" placeholder="Racontez ce qui vous a plu…"></textarea></div><button class="solid full">Publier mon avis</button></form>`);
}
async function submitReview(event, bookingId) { event.preventDefault(); const data = Object.fromEntries(new FormData(event.target)); try { await post('/api/reviews', { bookingId, rating: Number(data.rating), text: data.text }); closeModal(); toast('Merci, votre avis a été publié.'); await refreshListings(); await openBookings('trips'); } catch (error) { toast(error.message); } }
function openLegal() {window.open('/cgu','_blank','noopener')}
async function loadApp() {
  try {
    const me = await api('/api/me'); currentUser = me.user; csrfToken = me.csrf; currentSubscription = me.subscription; 
    updateNav(); if(location.hash==='#publier'){history.replaceState(null,'','/#hotes');openHost()} await refreshListings();
    const params = new URLSearchParams(location.search);
    if(params.has('card')&&currentUser){history.replaceState(null,'','/');await openBookings(params.get('card')==='host'?'host':undefined);}
    if(params.get('pay')==='approved'&&params.get('token')&&currentUser){
      await post('/api/paypal/settle',{token:params.get('token')});history.replaceState(null,'','/');await openBookings();toast('Paiement PayPal confirmé.');
    }else if(params.get('pay')==='cancel'){history.replaceState(null,'','/');toast('Paiement interrompu. Consultez Mes voyages.')}
    if(params.get('seller')==='connected'){history.replaceState(null,'','/');await openBookings('host')}





  } catch (error) { toast(error.message); }
}
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeModal(); });
loadApp();
