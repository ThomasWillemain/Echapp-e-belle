import { createReadStream } from 'node:fs';
import {legalLanguage} from './intl.mjs';
import http from 'node:http';
import { createHash, randomBytes, createHmac, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { DatabaseSync } from 'node:sqlite';
import { mkdir, readFile, stat } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const scrypt = promisify(scryptCallback);
const ROOT = dirname(fileURLToPath(import.meta.url));
try { process.loadEnvFile(resolve(ROOT, '.env')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
const PUBLIC_DIR = resolve(ROOT, 'outputs');
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';
const BASE_URL = (process.env.APP_BASE_URL || process.env.RENDER_EXTERNAL_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const SESSION_SECRET = process.env.SESSION_SECRET || randomBytes(48).toString('hex');
const DB_PATH = resolve(ROOT, process.env.DATABASE_PATH || './data/echappee.sqlite');
const bookingFee=Number(process.env.PLATFORM_FEE_PERCENT || '0');
const PAYPAL_MODE = process.env.PAYPAL_ENV === 'live' ? 'live' : 'sandbox';
const PAYPAL_API = PAYPAL_MODE === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
const PAYPAL_CLIENT_ID = process.env.PAYPAL_CLIENT_ID || '';
const PAYPAL_CLIENT_SECRET = process.env.PAYPAL_CLIENT_SECRET || '';
const COOKIE_SECURE = BASE_URL.startsWith('https://');
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14;
const BODY_LIMIT = 6 * 1024 * 1024;
const allowedTypes = new Set(['Montagne', 'Bord de mer', 'Campagne', 'Île']);
const mimeTypes = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon' };

if (SESSION_SECRET.length < 32) {
  console.error('SESSION_SECRET must contain at least 32 characters. Copy .env.example to .env and set a random value.');
  process.exit(1);
}

await mkdir(dirname(DB_PATH), { recursive: true });
const remote=Boolean(process.env.TURSO_DATABASE_URL);
if(remote!==Boolean(process.env.TURSO_AUTH_TOKEN))throw Error('Configuration Turso incomplète');
const db=remote?cloudDb():new DatabaseSync(DB_PATH);
function cloudDb(){
 const url=new URL(process.env.TURSO_DATABASE_URL.replace(/^libsql:/,'https:'));
 if(url.protocol!=='https:'||!url.hostname.endsWith('.turso.io'))throw Error('Adresse Turso invalide');
 async function execute(sql,args=[]){
  const values=args.map(v=>v==null?{type:'null'}:typeof v==='number'?Number.isInteger(v)?{type:'integer',value:String(v)}:{type:'float',value:v}:{type:'text',value:String(v)});
  const response=await fetch(new URL('/v2/pipeline',url),{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+process.env.TURSO_AUTH_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({requests:[{type:'execute',stmt:{sql,args:values}},{type:'close'}]}),signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error('Turso indisponible');
  const result=(await response.json()).results[0];
  if(result.type==='error')throw Error(result.error.message);
  const {cols,rows,affected_row_count}=result.response.result;
  return {changes:affected_row_count,rows:rows.map(row=>Object.fromEntries(cols.map(({name},i)=>[name,row[i].type==='integer'?Number(row[i].value):row[i].value??null])))};
 }
 return {async exec(script){for(const sql of script.split(';').map(s=>s.trim()).filter(Boolean))if(!sql.startsWith('PRAGMA'))await execute(sql)},
 prepare(sql){return {run:(...args)=>execute(sql,args),get:async(...args)=>(await execute(sql,args)).rows[0],all:async(...args)=>(await execute(sql,args)).rows}}};
}

await db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, name TEXT NOT NULL,
    salt TEXT NOT NULL, password_hash TEXT NOT NULL, paypal_merchant_id TEXT, created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY, csrf TEXT NOT NULL, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS subscriptions (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    paypal_id TEXT UNIQUE, status TEXT NOT NULL, updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS seller_onboarding (
    tracking_id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL, expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS listings (
    id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES users(id), title TEXT NOT NULL,
    place TEXT NOT NULL, type TEXT NOT NULL, price_cents INTEGER NOT NULL, description TEXT NOT NULL,
    image TEXT NOT NULL DEFAULT '', images_json TEXT NOT NULL DEFAULT '[]', status TEXT NOT NULL DEFAULT 'active',
    paypal_merchant_id TEXT, created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS bookings (
    id TEXT PRIMARY KEY, listing_id TEXT NOT NULL REFERENCES listings(id), guest_id TEXT NOT NULL REFERENCES users(id),
    owner_id TEXT NOT NULL REFERENCES users(id), starts_on TEXT NOT NULL, ends_on TEXT NOT NULL,
    guests INTEGER NOT NULL, total_cents INTEGER NOT NULL, status TEXT NOT NULL,
    paypal_order_id TEXT UNIQUE, capture_id TEXT, platform_fee_cents INTEGER NOT NULL DEFAULT 0, refund_id TEXT, refund_cents INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL, cancelled_at TEXT
  );
  CREATE INDEX IF NOT EXISTS booking_dates ON bookings(listing_id, starts_on, ends_on, status);
  CREATE TABLE IF NOT EXISTS support_chat (
    seq INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    staff INTEGER NOT NULL CHECK(staff IN (0,1)), body TEXT NOT NULL, created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS support_user_seq ON support_chat(user_id,seq);
  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY, listing_id TEXT NOT NULL REFERENCES listings(id), guest_id TEXT NOT NULL REFERENCES users(id),
    owner_id TEXT NOT NULL REFERENCES users(id), sender_id TEXT NOT NULL REFERENCES users(id),
    body TEXT NOT NULL, created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS message_thread ON messages(listing_id, guest_id, created_at);
  CREATE TABLE IF NOT EXISTS reviews (
    id TEXT PRIMARY KEY, booking_id TEXT NOT NULL UNIQUE REFERENCES bookings(id), author_id TEXT NOT NULL REFERENCES users(id),
    rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5), body TEXT NOT NULL, created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS webhook_events (id TEXT PRIMARY KEY, received_at TEXT NOT NULL);
`);
try { await db.exec('ALTER TABLE bookings ADD COLUMN platform_fee_cents INTEGER NOT NULL DEFAULT 0'); } catch (error) { if (!String(error.message).includes('duplicate column')) throw error; }
try { await db.exec('ALTER TABLE users ADD COLUMN paypal_merchant_id TEXT'); } catch (error) { if (!String(error.message).includes('duplicate column')) throw error; }

const hash = (value) => createHmac('sha256', SESSION_SECRET).update(value).digest('hex');
const nowIso = () => new Date().toISOString();
const money = (cents) => (cents / 100).toFixed(2);
const publicUser = (u) => ({ id: u.id, email: u.email, name: u.name });
const json = (res, status, value, headers = {}) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers });
  res.end(JSON.stringify(value));
};
const fail = (status, message, code) => Object.assign(new Error(message), { status, code });
const getCookie = (req, name) => (req.headers.cookie || '').split(';').map(x => x.trim()).find(x => x.startsWith(`${name}=`))?.slice(name.length + 1);
const cookie = (token, maxAge) => `eb_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${COOKIE_SECURE ? '; Secure' : ''}`;

async function rawBody(req) {
  const maxBytes = req.url.split('?')[0]==='/api/listings' ? BODY_LIMIT : 512*1024;
  if (Number(req.headers['content-length'])>maxBytes) throw fail(413,'La requête est trop volumineuse.');
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) throw fail(413, 'La requête est trop volumineuse.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8') || '{}';
}
async function body(req) {
  const raw=await rawBody(req);
  try { return JSON.parse(raw); }
  catch { throw fail(400, 'Le contenu reçu est invalide.'); }
}

async function currentSession(req) {
  const raw = getCookie(req, 'eb_session');
  if (!raw) return null;
  const row = (await db.prepare(`SELECT s.token_hash, s.csrf, s.expires_at, u.id, u.email, u.name
    FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND u.id NOT IN (SELECT user_id FROM suspended)`).get(hash(raw)));
  if (!row || row.expires_at < Date.now()) {
    if (row) (await db.prepare('DELETE FROM sessions WHERE token_hash=?').run(row.token_hash));
    return null;
  }
  return row;
}

async function requireSession(req) {
  const session = await currentSession(req);
  if (!session) throw fail(401, 'Connectez-vous pour continuer.', 'AUTH_REQUIRED');
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.headers['x-csrf-token'] !== session.csrf) {
    throw fail(403, 'La session a expiré. Actualisez la page et réessayez.', 'CSRF');
  }
  return session;
}

async function subscriptionStatus(userId) {
  return (await db.prepare("SELECT status FROM subscriptions WHERE user_id=? ORDER BY (status='active') DESC, updated_at DESC LIMIT 1").get(userId))?.status || 'inactive';
}

// Keep dated declarations with each listing, without exposing residence status publicly.
for(const [table,column] of [['users','terms_version'],['listings','declaration_json'],['bookings','pay_lock'],['bookings','card_account'],['listings','deposit_pct'],['bookings','deposit_pct'],['bookings','deposit_id'],['bookings','card_step'],['bookings','deposit_refund'],['users','card_host'],['users','card_enabled']]){
  const fields=await db.prepare('PRAGMA table_info('+table+')').all();
  if(!fields.some(field=>field.name===column)){
    try{await db.exec('ALTER TABLE '+table+' ADD COLUMN '+column+' TEXT')}
    catch(error){if(!/duplicate column name/i.test(error.message))throw error}
  }
}
const termsVersion='2026-12-27.4';
function validNumber(n){
 return /^(?:\d{2}|2[AB])\d{9}[A-Z0-9]{2}$/.test(n)&&!/^00|^(.)\1{12}$/.test(n);
}
const currentYear=()=>Number(new Intl.DateTimeFormat('fr',{year:'numeric',timeZone:'Europe/Paris'}).format(new Date()));
function annualDeclaration(d){
 const y=currentYear(), cap=Number(d.cap);
 if(+d.year!==y||!Number.isInteger(cap)||cap<90||cap>120)throw fail(400,'Actualisez le formulaire et indiquez le plafond communal de 90 à 120 jours.');
 const entries={};
 for(const [year,value] of [[y,d.outside],[y+1,d.nextOutside]]){
   if(!/^\d{1,3}$/.test(String(value))||Number(value)>366)throw fail(400,'Renseignez les nuits hors plateforme pour chaque année, y compris zéro.');
   entries[year]={cap,outside:Number(value)};
 }
 return entries;
}
// Compare both years inside the INSERT so competing requests cannot overspend a quota.
function checkNights(listing,start,end,exclude=''){
 const d=JSON.parse(listing.declaration_json);
 if(d.category!=='Meublé en France')return {sql:'',args:[]};
 if(!validNumber(d.registration)||!['Oui','Non'].includes(d.residence))throw fail(409,'Déclaration à vérifier.');
 if(d.residence!=='Oui')return {sql:'',args:[]};
 let sql=' AND EXISTS (SELECT 1 FROM listings WHERE id=? AND status=\'active\' AND declaration_json=?)',args=[listing.id,listing.declaration_json];
 for(let y=+start.slice(0,4);y<=+end.slice(0,4);y++){
  const lo=y+'-01-01',hi=(y+1)+'-01-01';
  if(end<=lo)break;
  const q=d.quotas?.[y];
  if(!q||!Number.isInteger(q.cap)||q.cap<90||q.cap>120||!Number.isInteger(q.outside)||q.outside<0)throw fail(409,'Plafond à confirmer par l’hôte pour '+y+'.');
  const requested=(Date.parse(end<hi?end:hi)-Date.parse(start>lo?start:lo))/86400000;
  sql+=` AND (SELECT coalesce(sum(julianday(min(b.ends_on,?))-julianday(max(b.starts_on,?))),0)
    FROM bookings b JOIN listings l ON b.listing_id=l.id
    WHERE b.id<>? AND json_extract(l.declaration_json,'$.registration')=? AND b.status IN ('confirmed','pending')
    AND b.starts_on<? AND b.ends_on>?)<=?`;
  args.push(hi,lo,exclude,d.registration,hi,lo,q.cap-q.outside-requested);
 }
 return {sql,args};
}
const foreignRegions = new Set('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO GA GB GD GE GG GH GI GL GM GN GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MP MR MS MT MU MV MW MX MY MZ NA NE NF NG NI NL NO NP NR NU NZ OM PA PE PG PH PK PL PN PR PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WS YE ZA ZM ZW'.split(' '));
function listingDeclaration(data){
  const country=data.category==='Hébergement hors de France'?data.country:'FR';
  if(data.category==='Hébergement hors de France' ? !foreignRegions.has(country) : data.country && data.country!=='FR')throw fail(400,'Vérifiez le pays et la catégorie du logement.');
  const hostType=String(data.hostType||''),category=String(data.category||''),capacity=Number(data.capacity);
  const registration=category==='Meublé en France'?String(data.registration||'').replace(/\s/g,'').toUpperCase():String(data.registration||'').trim();
  const professional=hostType==='Professionnel'?String(data.professional||'').trim():'';
  const residence=category==='Meublé en France'?String(data.residence||''):'';
  if(!['Particulier','Professionnel'].includes(hostType)||!['Meublé en France','Autre hébergement en France','Hébergement hors de France'].includes(category)||!Number.isInteger(capacity)||capacity<1||capacity>16)throw fail(400,'Précisez le statut du loueur, la catégorie et la capacité.');
  if(hostType==='Professionnel'&&(professional.length<15||professional.length>600))throw fail(400,'Complétez vos informations professionnelles publiques.');
  if(registration.length>80||category==='Meublé en France'&&(!validNumber(registration)||!['Oui','Non'].includes(residence)))throw fail(400,'Vérifiez les 13 caractères du numéro de meublé et le statut de résidence principale.');
  const quotas=residence==='Oui'?annualDeclaration(data):null;
  if(data.attestation!==termsVersion)throw fail(400,'La déclaration de l’hôte est nécessaire.');
  return JSON.stringify({country,hostType,category,capacity,professional,registration,residence,quotas,version:termsVersion,declaredAt:nowIso()});
}
async function listingRow(row) {
  const {country,category,hostType,capacity,registration,professional}=JSON.parse(row.declaration_json||'{}');
  const owner = (await db.prepare('SELECT name FROM users WHERE id=?').get(row.owner_id));
  const review = (await db.prepare(`SELECT AVG(r.rating) rating, COUNT(*) count FROM reviews r
    JOIN bookings b ON b.id=r.booking_id WHERE b.listing_id=?`).get(row.id));
  return { depositPct:Number(row.deposit_pct||0), id: row.id, title: row.title, place: row.place, country: country || (category && category!=='Hébergement hors de France'?'FR':''), type: row.type, price: row.price_cents / 100,
    rating: review.count ? Number(review.rating).toFixed(2) : 'Nouveau', reviews: review.count,
    hostType,capacity,registration,professional,status:row.status, tag: '', img: row.image, images: JSON.parse(row.images_json), desc: row.description, owner: owner?.name || 'Hôte' };
}

const onlineReady=()=>Boolean((PAYPAL_MODE==='live'||BASE_URL.startsWith('http://127.0.0.1:'))&&PAYPAL_CLIENT_ID&&PAYPAL_CLIENT_SECRET&&process.env.PAYPAL_MARKETPLACE_APPROVED==='true'&&process.env.PAYPAL_PLATFORM_MERCHANT_ID&&process.env.PAYPAL_BN_CODE&&process.env.PAYPAL_WEBHOOK_ID);
function safePaypal(value){try{const u=new URL(value);return u.protocol==='https:'&&(u.hostname==='paypal.com'||u.hostname.endsWith('.paypal.com'))}catch{return false}}
async function paypalToken() {
  if (!PAYPAL_CLIENT_ID || !PAYPAL_CLIENT_SECRET) throw fail(503, 'Le paiement PayPal attend la configuration des identifiants API.');
  const auth = Buffer.from(`${PAYPAL_CLIENT_ID}:${PAYPAL_CLIENT_SECRET}`).toString('base64');
  const response = await fetch(`${PAYPAL_API}/v1/oauth2/token`, { method: 'POST', headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials' });
  const result = await response.json();
  if (!response.ok) throw fail(502, `PayPal OAuth a répondu ${response.status}. Vérifiez les identifiants et le mode ${PAYPAL_MODE}.`);
  return result.access_token;
}

function paypalAssertion(merchantId) {
  const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${b64({ alg: 'none' })}.${b64({ iss: PAYPAL_CLIENT_ID, payer_id: merchantId })}.`;
}
async function paypalApi(path, method = 'GET', payload, requestId, actingMerchantId) {
  const token = await paypalToken();
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  if (requestId) headers['PayPal-Request-Id'] = requestId;
  if (process.env.PAYPAL_BN_CODE) headers['PayPal-Partner-Attribution-Id'] = process.env.PAYPAL_BN_CODE;
  if (actingMerchantId) headers['PayPal-Auth-Assertion'] = paypalAssertion(actingMerchantId);
  const response = await fetch(`${PAYPAL_API}${path}`, { method, headers, ...(payload ? { body: JSON.stringify(payload) } : {}) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error('PayPal API error', response.status, result.name || result.error || 'unknown');
    throw fail(502, `PayPal a refusé la demande (${response.status}). Vérifiez le mode et les autorisations de l’application.`);
  }
  return result;
}

async function verifyWebhook(req, event, exactBody) {
  const webhookId = process.env.PAYPAL_WEBHOOK_ID;
  if (!webhookId) throw fail(503, 'PAYPAL_WEBHOOK_ID doit être configuré avant de traiter les notifications.');
  const headers = req.headers;
  const fields={
    auth_algo: headers['paypal-auth-algo'], cert_url: headers['paypal-cert-url'],
    transmission_id: headers['paypal-transmission-id'], transmission_sig: headers['paypal-transmission-sig'],
    transmission_time: headers['paypal-transmission-time'], webhook_id: webhookId
  };
  const token=await paypalToken();
  const prefix=JSON.stringify(fields).slice(0,-1);
  const response=await fetch(`${PAYPAL_API}/v1/notifications/verify-webhook-signature`,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:`${prefix},"webhook_event":${exactBody}}`});
  const result=await response.json().catch(()=>({}));if(!response.ok)throw fail(502,'PayPal n’a pas pu vérifier la signature du webhook.');
  return result.verification_status === 'SUCCESS';
}

const linkId = process.env.STRIPE_PAYMENT_LINK_ID;
const stripeReady = () => Boolean(remote && linkId && process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET);

// Separate direct charges on the host's Stripe account from platform subscriptions.
let connectReady=false;
const merchantCountries='AE AT AU BE BG BR CA CH CY CZ DE DK EE ES FI FR GB GI GR HK HR HU IE IN IT JP LI LT LU LV MT MX MY NL NO NZ PL PT RO SE SG SI SK TH US'.split(' ');
async function createMerchant(user,country){
  if(!merchantCountries.includes(country))throw fail(400,'Choisissez votre pays d’établissement Stripe. Le paiement sur place reste possible.');
  const payload={identity:{country},dashboard:'full',
    defaults:{responsibilities:{fees_collector:'stripe',losses_collector:'stripe'}},
    configuration:{merchant:{capabilities:{card_payments:{requested:true}}}}};
  const response=await fetch('https://api.stripe.com/v2/core/accounts',{
    method:'POST',headers:{Authorization:'Bearer '+process.env.STRIPE_SECRET_KEY,
      'Content-Type':'application/json','Stripe-Version':'2026-12-16.endive',
      'Idempotency-Key':'eb-merchant-v2-'+user},
    body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});
  const a=await response.json().catch(()=>({}));
  if(!response.ok||!/^acct_[a-zA-Z0-9]+$/.test(a.id||'')||a.livemode!==/^[sr]k_live_/.test(process.env.STRIPE_SECRET_KEY)){
    console.warn('Stripe merchant',response.status,String(a.error?.code||'invalid_response').slice(0,55));
    throw fail(503,'Stripe n’a pas confirmé le compte marchand. Vérifiez votre pays ou contactez le support. Le paiement sur place reste disponible.');
  }
  return a;
}
async function connectApi(path,fields,account,key){
  if(!stripeReady())throw fail(503,'Stripe indisponible.');
  const headers={Authorization:'Bearer '+process.env.STRIPE_SECRET_KEY,'Stripe-Version':'2025-09-30.clover'};
  if(account)headers['Stripe-Account']=account;
  if(key)headers['Idempotency-Key']=key;
  const r=await fetch('https://api.stripe.com/v1/'+path,{headers,method:fields?'POST':'GET',
    body:fields?new URLSearchParams(fields):undefined,signal:AbortSignal.timeout(10000)});
  if(!r.ok){
    const err=(await r.json().catch(()=>({}))).error;
    console.warn('Connect unavailable',r.status,String(err?.code||'unknown').slice(0,50));
    const failure=fail(503,'Opération Stripe indisponible. Vérifiez le statut du séjour avant tout autre règlement.'); failure.rejected=r.status===400||r.status===403;throw failure;
  }
  return r.json();
}
async function checkConnect(){
  if(!stripeReady()||(!/^[sr]k_live_/.test(process.env.STRIPE_SECRET_KEY)&&!BASE_URL.startsWith('http://127.0.0.1:')))return;
  try{
    const list=await connectApi('accounts?limit=1');
    connectReady=list.object==='list';
    console.log('Connect accounts accessible',connectReady);
  }catch{connectReady=false;}
}
void checkConnect();
setInterval(checkConnect,1800000).unref();
async function hostReady(acct){
  if(!/^acct_[a-zA-Z0-9]+$/.test(acct||''))return false;
  const a=await connectApi('accounts/'+acct);
  return a.id===acct&&a.charges_enabled===true&&a.payouts_enabled===true&&a.capabilities?.card_payments==='active';
}
function depositAmount(b){
 const pct=Number(b.deposit_pct);
 const amount=Math.round(b.total_cents*pct/100);
 return Number.isInteger(pct)&&pct>=10&&pct<=50&&amount>=50&&b.total_cents-amount>=50?amount:0;
}
function payable(b,step){
 const part=depositAmount(b);
 if(step==='balance'&&part&&b.deposit_id)return b.total_cents-part;
 if(step==='deposit'&&part&&!b.deposit_id)return part;
 if(step==='full'&&!b.deposit_id)return b.total_cents;
 throw fail(409,'Échéance indisponible. Actualisez le séjour.');
}
async function cardSession(b,stop=false){
  const step=b.card_step||'full',amount=payable(b,step);
  const token=b.pay_lock;
  if(!token?.startsWith('card:'))return;
  const path='checkout/sessions/';
  let session;
  if(token.startsWith('card:cs_')){
    const sid=token.slice(5);
    session=await connectApi(path+sid,null,b.card_account);
    if(session.id!==sid)throw fail(409,'Vérification Stripe impossible.');
    if(stop&&session.status==='open')session=await connectApi(path+sid+'/expire',{},b.card_account,'stop-'+sid);
  }else{
    const [,nonce,until]=token.split(':');
    if(!nonce||!Number(until))throw fail(409,'Paiement à vérifier.');
    session=await connectApi('checkout/sessions',{
      mode:'payment','payment_method_types[0]':'card',client_reference_id:b.id,
      'line_items[0][price_data][currency]':'eur','line_items[0][price_data][unit_amount]':String(amount),
      'line_items[0][price_data][product_data][name]':(step==='deposit'?'Acompte · ':step==='balance'?'Solde · ':'')+'Séjour du '+b.starts_on+' au '+b.ends_on,
      'line_items[0][quantity]':'1',expires_at:until,
      success_url:BASE_URL+'/?card=return',cancel_url:BASE_URL+'/?card=return'
    },b.card_account,'stay-'+nonce).catch(async error=>{
      if(error.rejected&&Number(until)>Date.now()/1000+1850)
        await db.prepare('UPDATE bookings SET pay_lock=NULL,card_step=NULL,card_account=CASE WHEN deposit_id IS NULL THEN NULL ELSE card_account END WHERE id=? AND pay_lock=? AND capture_id IS NULL').run(b.id,token);
      throw error;
    });
  }
  if(session.client_reference_id!==b.id||session.amount_total!==amount||session.currency!=='eur'||
    session.mode!=='payment'||!/^cs_(test|live)_[a-zA-Z0-9]+$/.test(session.id)||
    session.livemode!==/^[sr]k_live_/.test(process.env.STRIPE_SECRET_KEY))throw fail(409,'Vérification du montant ou du séjour impossible.');
  if(session.status==='complete'&&session.payment_status==='paid'&&/^pi_[a-zA-Z0-9]+$/.test(session.payment_intent)){
    if(session.payment_intent===b.deposit_id)throw fail(409,'Paiement déjà comptabilisé.');
    const column=step==='deposit'?'deposit_id':'capture_id';
    await db.prepare("UPDATE bookings SET "+column+"=?,pay_lock=NULL,card_step=NULL WHERE id=? AND pay_lock=? AND capture_id IS NULL AND status='confirmed'").run(session.payment_intent,b.id,token);
  }else if(session.status==='expired'&&session.payment_status==='unpaid'){
    await db.prepare('UPDATE bookings SET pay_lock=NULL,card_step=NULL,card_account=CASE WHEN deposit_id IS NULL THEN NULL ELSE card_account END WHERE id=? AND pay_lock=? AND capture_id IS NULL').run(b.id,token);
  }else if(session.status==='open'&&session.payment_status==='unpaid'&&session.url?.startsWith('https://checkout.stripe.com/')){
    const next='card:'+session.id;
    if(next!==token){
      const saved=await db.prepare("UPDATE bookings SET pay_lock=? WHERE id=? AND pay_lock=? AND status='confirmed'").run(next,b.id,token);
      if(!saved.changes)return;
    }
    return session.url;
  }
}
let syncing=false;
async function syncCards(user){
  if(!stripeReady()||(!user&&syncing))return;
  if(!user)syncing=true;
  try{
    const rows=await db.prepare("SELECT * FROM bookings WHERE status='confirmed' AND pay_lock LIKE 'card:%'"+(user?' AND (guest_id=? OR owner_id=?)':'')+' ORDER BY random() LIMIT 5').all(...(user?[user,user]:[]));
    await Promise.allSettled(rows.map(b=>cardSession(b)));
  }finally{if(!user)syncing=false;}
}
setInterval(()=>syncCards().catch(()=>console.warn('Card sync deferred')),120000).unref();

async function stripe(path, data) {
  if (!stripeReady()) throw fail(503,'Stripe reste à configurer.');
  const response = await fetch('https://api.stripe.com/v1/'+path,{
    headers:{Authorization:'Bearer '+process.env.STRIPE_SECRET_KEY},
    method:data?'POST':'GET',body:data?new URLSearchParams(data):undefined,signal:AbortSignal.timeout(12000)
  });
  if(!response.ok) throw fail(502,'Stripe ne peut pas confirmer cette opération.');
  return response.json();
}
function monthly(items) {
  const item=items?.data?.[0], price=item?.price;
  if(items?.has_more || items?.data?.length!==1 || item.quantity!==1 || price?.currency!=='eur' ||
     price.unit_amount!==1000 || price.recurring?.interval!=='month' || price.recurring.interval_count!==1 ||
     price.recurring.usage_type==='metered' || item.adjustable_quantity?.enabled)
    throw fail(409,'Le tarif Stripe doit être de 10 € par mois.');
}
await db.exec('CREATE TABLE IF NOT EXISTS stripe_refs(ref TEXT PRIMARY KEY,owner TEXT UNIQUE REFERENCES users(id),created INTEGER)');
let monthlyPlanVerified=false;
async function verifyMonthlyLink(){
  const link=await stripe('payment_links/'+linkId+'?expand[]=line_items');
  if(!link.active || link.id!==linkId || !link.url?.startsWith('https://') || link.subscription_data?.trial_period_days || link.restrictions?.completed_sessions?.limit===0)
    throw fail(409,'Lien Stripe indisponible.');
  monthly(link.line_items);
  monthlyPlanVerified=link.livemode===true;
  return link;
}
if(stripeReady()) verifyMonthlyLink().catch(()=>console.warn('Tarif Stripe non confirmé au démarrage.'));
async function subscribe(s,res){
  const link=await verifyMonthlyLink();
  const ref=(await db.prepare('SELECT ref FROM stripe_refs WHERE owner=?').get(s.id))?.ref || randomBytes(24).toString('hex');
  (await db.prepare('INSERT OR REPLACE INTO stripe_refs VALUES(?,?,?)').run(ref,s.id,Date.now()));
  const url=new URL(link.url);
  url.searchParams.set('client_reference_id',ref);
  return json(res,200,{approvalUrl:url.href});
}
async function stripeHook(req,res){
  const raw=await rawBody(req);
  const fields=(req.headers['stripe-signature']||'').split(',');
  const t=fields.find(x=>x.startsWith('t='))?.slice(2);
  if(!stripeReady() || !Number.isFinite(+t) || Math.abs(Date.now()/1000-t)>300)throw fail(400,'Signature invalide.');
  const mac=createHmac('sha256',process.env.STRIPE_WEBHOOK_SECRET).update(t+'.'+raw).digest();
  if(!fields.some(x=>/^v1=[a-f0-9]{64}$/.test(x)&&timingSafeEqual(mac,Buffer.from(x.slice(3),'hex'))))throw fail(400,'Signature invalide.');
  const event=JSON.parse(raw), obj=event.data.object;
  const done=()=>json(res,200,{received:true});
  if((await db.prepare('SELECT 1 FROM webhook_events WHERE id=?').get(event.id)))return done();
  const checkout=['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(event.type);
  if(!checkout && !['customer.subscription.updated','customer.subscription.deleted'].includes(event.type))return done();
  if(checkout && (obj.payment_link!==linkId || obj.mode!=='subscription'))return done();
  const id=checkout?obj.subscription:obj.id;
  if(!/^sub_[a-zA-Z0-9]+$/.test(id))return done();
  const existing=(await db.prepare('SELECT user_id FROM subscriptions WHERE paypal_id=?').get(id));
  const ref=checkout && (await db.prepare('SELECT owner FROM stripe_refs WHERE ref=?').get(obj.client_reference_id||''));
  const owner=existing?.user_id || ref?.owner;
  if(!owner)return done();
  const sub=await stripe('subscriptions/'+id);
  let status=sub.status;
  try {monthly(sub.items)} catch {status='inactive'}
  if(status==='active' && sub.collection_method!=='charge_automatically')status='inactive';
  // A plain UPDATE preserves the mail trigger's INSERT OR IGNORE policy on reactivation.
  // Keep the upsert for concurrent first deliveries of the same subscription.
  if(existing) {
    await db.prepare('UPDATE subscriptions SET status=?,updated_at=? WHERE paypal_id=? AND user_id=?').run(status,nowIso(),id,owner);
  } else {
    await db.prepare('INSERT INTO subscriptions VALUES(?,?,?,?,?) ON CONFLICT(paypal_id) DO UPDATE SET status=excluded.status,updated_at=excluded.updated_at').run(randomBytes(12).toString('hex'),owner,id,status,nowIso());
  }
  (await db.prepare('INSERT OR IGNORE INTO webhook_events VALUES(?,?)').run(event.id,nowIso()));
  return done();
}

const visibleListings=`FROM listings l WHERE l.status='active' AND l.declaration_json IS NOT NULL AND l.owner_id NOT IN (SELECT user_id FROM suspended) AND
      (SELECT status FROM subscriptions WHERE user_id=l.owner_id ORDER BY (status='active') DESC, updated_at DESC LIMIT 1)='active'`;
const publicListings=visibleListings+' ORDER BY l.created_at DESC';
const guides = {
  '/outils-location-saisonniere': {
    label:'Outils gratuits',target:'outils',action:'Préparer mon annonce',
    title:'Outils gratuits pour votre location saisonnière',
    intro:'Estimez vos revenus locatifs, rédigez une annonce et téléchargez un inventaire de logement. Sans inscription, vos saisies restent dans votre navigateur.',
    sections:[
      ['Guide du propriétaire · avant la mise en ligne','Vérifiez les formalités locales auprès de votre mairie. Photographiez chaque pièce, détaillez les couchages et mesurez les distances annoncées. Indiquez aussi les contraintes comme un escalier ou le bruit de la rue.'],
      ['Avant de confirmer un séjour','Vérifiez le calendrier sur tous vos canaux. Faites préciser les dates et le nombre de voyageurs. Récapitulez le montant total, les frais obligatoires, les conditions d’annulation et les modalités de règlement par écrit.'],
      ['À chaque arrivée et départ','Parcourez le logement pièce par pièce avec le voyageur. Notez le nombre et l’état des équipements dans l’inventaire et conservez chacun une copie. Après le séjour, actualisez votre liste avant la prochaine arrivée.'],
      ['Comment choisir un canal de diffusion ?','Comparez le coût sur une saison complète, y compris les mois creux. <a href="/location-vacances-sans-commission">Simulez une commission et un abonnement</a> avec les mêmes recettes.']
    ]
  },
  '/location-vacances-sans-commission': {
    label:'Comparer les frais', target:'comparateur', action:'Préparer mon annonce',
    title:'Location de vacances sans commission ou au pourcentage ?',
    intro:'Comparez le coût d’un abonnement à 10 € par mois avec une commission sur vos réservations. Simulez une saison pour votre gîte, chalet ou appartement.',
    sections:[
      ['Quel volume de réservations couvre le forfait ?', 'Pour trois mois à 10 €, le forfait coûte 30 €. Avec une commission hypothétique de 5 %, vous atteignez ce même coût à 600 € de réservations. À 400 €, la commission coûte 20 €. À 1 200 €, elle coûte 60 €. Sans réservation, le forfait reste dû pour les mois souscrits.'],
      ['Comment comparer deux canaux de réservation ?', 'Prenez la même période et uniquement les séjours que chaque canal pourrait vous apporter. Distinguez les frais supportés par le voyageur, la commission hôte, le coût des paiements et les prestations de conciergerie. Comparez aussi les services compris et le nombre de demandes réellement reçues.'],
      ['Où publier son annonce de location saisonnière ?', 'Un site personnel convient si vos voyageurs vous connaissent déjà. Une plateforme peut faciliter la découverte du logement. Si vous utilisez plusieurs canaux, mettez vos disponibilités à jour dès confirmation et vérifiez les dates avant chaque accord.'],
      ['Comment préparer une réservation en direct ?', 'Précisez les couchages, le tarif total, les frais obligatoires, les horaires et les conditions d’annulation. Avant de confirmer, récapitulez par écrit les dates, le nombre de voyageurs et le mode de règlement. Sur Échappée belle, le voyageur peut régler son séjour sur place.'],
      ['Comment essayer Échappée belle ?', 'Vous pouvez <a href="/devenir-hote">préparer votre annonce gratuitement</a>. La publication nécessite une validation et un abonnement de 10 € par mois, renouvelé automatiquement. La résiliation prend effet en fin de période payée. Aucune réservation n’est garantie.']
    ]
  },

  '/sejours': {
    label:'Guide des séjours', title:'Comparer deux locations de vacances',
    intro:'Calculez le prix total de deux séjours, frais compris, puis vérifiez les couchages, les accès et les conditions de réservation avec le propriétaire.',
    sections:[
      ['Pourquoi le tarif à la nuit peut tromper','Dans l’exemple ci-dessus, trois nuits à 80 € avec 65 € de frais reviennent à 305 €. À 95 € la nuit et 10 € de frais, le second séjour coûte 295 €. Pour quatre nuits, la première location devient moins chère de 5 €. Comparez à durée égale et pour le même nombre de personnes.'],
      ['Le message à envoyer au propriétaire','« Bonjour, nous serions quatre, dont deux enfants. Pouvez-vous confirmer le prix total pour nos dates, les dimensions des lits, la présence de draps et le montant de la caution ? Quels frais resteraient à régler à l’arrivée ? » Ajoutez vos contraintes, par exemple un accès sans escalier ou une place pour une voiture haute.'],
      ['Pour partir à pied','En bord de mer, demandez à votre hôte le temps de marche réel jusqu’à la plage. Sur une île, vérifiez aussi les horaires du dernier bateau et la distance entre le débarcadère et le logement.'],
      ['Pour séjourner au vert','En montagne, repérez le départ des sentiers et les accès en hiver. À la campagne, vérifiez la distance des commerces et les possibilités de stationnement si vous arrivez tard.'],
      ['Avant de confirmer','Sélectionnez le même nombre de voyageurs et les mêmes dates. Pour trois nuits à 80 € la nuit, comptez 240 € avant les éventuels frais indiqués. Vérifiez le total, les couchages et les conditions d’annulation avant de vous engager. La demande est gratuite et valable 48 heures au maximum. Signez un contrat écrit avec le propriétaire puis réglez-le sur place ou via le bouton PayPal de Mes voyages lorsque cette option est disponible. Ne suivez aucun lien de paiement reçu par message.']
    ], action:'Explorer les séjours', target:'sejours'
  },
  '/devenir-hote': {
    label:'Guide des hôtes', title:'Publier une location de vacances en France ou à l’étranger',
    intro:'En France ou à l’étranger, préparez gratuitement votre annonce. Publiez pour 10 € par mois, sans commission de la plateforme sur les réservations.',
    sections:[
      ['Comment publier à l’étranger ?', 'Choisissez « Hébergement hors de France », puis le pays et la ville. Vérifiez les obligations locales et indiquez votre numéro d’enregistrement si nécessaire. Les annonces sont vérifiées avant publication.'],
      ['Comment régler un séjour à l’étranger ?', 'Les tarifs sont en euros. Convenez avec l’hôte des modalités de paiement sur place. La carte est proposée si le compte Stripe Connect de l’hôte est éligible et activé. Votre banque peut appliquer des frais de change.'],
      ['Combien coûte la publication sans commission ?', 'Le forfait hôte de 10 € par mois reste dû même si vous ne recevez aucune réservation. <a href="/location-vacances-sans-commission">Comparer le forfait à une commission sur ma saison</a>.'],
      ['Préparer une saison','<a href="/outils-location-saisonniere">Calculer mes revenus, générer mon texte et télécharger un inventaire</a>. Ces outils sont gratuits et ne nécessitent pas de compte.'],
      ['Comment déposer votre annonce','Sur la <a href="/#hotes">page des propriétaires</a>, choisissez « Créer mon annonce » puis connectez-vous. Activez votre abonnement avant de soumettre votre annonce. Indiquez la commune, le type d’hébergement, votre statut et le nombre de voyageurs. L’équipe examine la déclaration avant publication. Un abonnement actif est nécessaire pour rendre le logement visible.'],
      ['Un exemple de description précise','« Appartement de 42 m² au deuxième étage sans ascenseur. Une chambre avec lit de 160 cm et un canapé convertible dans le salon. Plage à 12 minutes à pied par un chemin en pente. Draps fournis, parking public payant à 200 m. » Remplacez chaque détail par les caractéristiques réelles de votre logement.'],
      ['Montrez le logement pièce par pièce','Commencez par une vue d’ensemble en lumière naturelle. Ajoutez une photo de chaque couchage et de la salle de bains. Indiquez si la terrasse ou le jardin est partagé.'],
      ['Précisez les détails pratiques','Un canapé convertible dans le salon et une chambre fermée ne répondent pas aux mêmes besoins. Décrivez la répartition des lits, les escaliers et le trajet depuis le stationnement.'],
      ['Quel prix indiquer ?','Pour une location à 85 € la nuit, quatre nuits représentent 340 €. Si un forfait ménage de 40 € s’ajoute, précisez-le dès l’annonce et confirmez par écrit le total de 380 € ainsi que toute autre somme due. Distinguez toujours le prix du séjour de la caution restituable.'],
      ['Après la première demande','Retrouvez les demandes dans Mes logements. Vérifiez vos disponibilités, les nuits déjà louées ailleurs et les conditions de règlement avec le voyageur. Une demande expire au plus tard après 48 heures. Confirmez uniquement après accord écrit. Consultez les <a href="/cgu">conditions de publication et de résiliation</a>.'],
      ['Préparez la mise en ligne','Vérifiez votre prix par nuit et vos disponibilités avant de signer un contrat. L’abonnement hôte coûte 10 € par mois via Stripe. Avec Stripe Connect, vous pouvez proposer la carte en une fois ou un acompte avec solde avant l’arrivée. Le paiement sur place reste possible.']
    ], action:'Commencer mon annonce', target:'hotes'
  }
};
const publisherInfo=(process.env.LEGAL_PUBLISHER_FR||'Prenium Studio, France.').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replace('SIREN 932 066 954.', 'SIREN 932 066 954. SIRET du siège 932 066 954 00011.');
const legalPages={
 '/mentions-legales':{label:'Mentions légales',title:'Mentions légales',intro:'Prenium Studio exerce une activité de prestation de services numériques. Échappée belle permet de publier des annonces de locations de vacances et de mettre en relation les hôtes et les voyageurs.',sections:[
 ['Édition du service',publisherInfo+' Pour contacter l’éditeur, signaler un contenu ou obtenir des informations sur le service, utilisez le <a href="/contact">formulaire de contact</a>.'],
 ['Immatriculation et tarifs','Inscription au Registre national des entreprises le 18 août 2024. <a href="https://annuaire-entreprises.data.gouv.fr/entreprise/thomas-willemain-932066954">Consulter la fiche officielle de l’entreprise</a>. Abonnement hôte de 10 € par mois, TVA non facturée par Prenium Studio. Le prix du séjour relève de l’hôte.'],
 ['Hébergement','Render Services, Inc., 525 Brannan Street, Suite 300, San Francisco, CA 94107, États-Unis. Téléphone publié pour les notifications de droits d’auteur (DMCA) — <a href="tel:+14153198186">+1 415 319 8186</a>. E-mail juridique — legal@render.com. <a href="https://render.com/terms">Coordonnées officielles</a>. <a href="https://render.com/contact">Contacter Render</a>. La base de données est fournie par Turso.'],
 ['Propriété intellectuelle','Les auteurs conservent leurs droits sur les textes, photographies et illustrations. Les hôtes autorisent leur affichage sur le site pour présenter leurs annonces. Les photographies d’illustration proviennent notamment d’Unsplash. Elles ne décrivent pas un hébergement particulier.'],
 ['Signalement','Indiquez le lien ou le titre de l’annonce, les faits précis, la date et un moyen de vous répondre. Ne transmettez aucun numéro de carte ni mot de passe. L’équipe peut masquer le contenu pendant son examen.'],
 ['Réclamation et médiation','Adressez votre réclamation écrite à Prenium Studio par <a href="/contact">formulaire</a>, par e-mail ou par courrier. Conservez une copie datée. Pour un litige de consommation avec Prenium Studio portant sur son service, après une réclamation écrite préalable restée sans solution, vous pouvez saisir gratuitement le Centre de la Médiation de la Consommation de Conciliateurs de Justice (CM2C), dans l’année suivant votre réclamation. Déposez votre dossier sur <a href="https://www.cm2c.net/">www.cm2c.net</a> ou écrivez à CM2C, 14 rue Saint-Jean, 75017 Paris. Joignez la réclamation et les justificatifs utiles. Pour un litige avec un hébergeur professionnel concernant le séjour, consultez les coordonnées du médiateur désigné par cet hébergeur.']
 ]},
 '/cgu':{label:'CGU',title:'Conditions générales d’utilisation',intro:'Version du 27 décembre 2026 (révision 2). Ces conditions précisent les règles du service Échappée belle pour les voyageurs et les hôtes.',sections:[
 ['Rôle de chacun','La prestation de services numériques de Prenium Studio comprend les outils de publication, de messagerie et de réservation. L’hôte propose et fournit le séjour. Le contrat d’hébergement lie le voyageur à l’hôte. Vérifiez son statut professionnel ou particulier, les équipements, l’accessibilité et le prix avant tout engagement. Les protections propres aux contrats de consommation dépendent notamment du statut du prestataire.'],
 ['Compte et sécurité','Vous devez avoir la capacité de conclure le contrat, communiquer des informations exactes et garder vos identifiants confidentiels. Signalez sans délai tout accès non autorisé. Vous pouvez demander la fermeture du compte via le formulaire de contact. Vérifiez séparément le sort des séjours en cours et de votre abonnement.'],
 ['Publication et classement','L’hôte doit disposer du droit de louer et respecter les obligations locales, notamment les déclarations, autorisations, règles de sécurité et taxes applicables. Il précise dans son annonce son statut, la capacité réelle, les frais et les restrictions. Les photos doivent être fidèles et utilisées avec autorisation. La publication exige un abonnement actif et la validation de l’équipe. Les annonces visibles sont classées de la plus récente à la plus ancienne, puis filtrées par destination et catégorie. Aucun supplément ne permet de remonter dans le classement.'],
 ['Déclaration de l’hôte','Avant toute publication, l’hôte déclare sur l’honneur avoir accompli les formalités applicables, notamment la déclaration et, le cas échéant, l’autorisation préalable de changement d’usage. Pour un meublé en France, il précise si le bien est sa résidence principale et fournit son numéro de déclaration. Pour une résidence principale, il vérifie auprès de la mairie le plafond annuel (120 jours, réduit localement jusqu’à 90) et actualise les nuits réservées ailleurs dans Mes logements avant toute nouvelle demande. Les demandes en cours et les séjours confirmés comptent par année civile. Chaque année, actualisez la déclaration pour ouvrir la suivante. Toute dérogation nécessite un examen préalable. Il communique tout changement ou demande de retrait via le formulaire de contact.'],
 ['Abonnement des propriétaires','Le service de publication coûte 10 € par mois avec renouvellement mensuel via Stripe. Le montant et les conditions du paiement sont affichés avant validation. La souscription ne garantit aucune réservation. Depuis votre espace, choisissez Abonnement propriétaire puis Résilier mon abonnement. La résiliation est demandée pour la fin de la période payée. La date effective est communiquée par e-mail. Les annonces cessent alors d’être visibles. La suppression d’une annonce ou la suspension du compte ne résilie pas automatiquement l’abonnement.'],
 ['Rétractation','Si vous souscrivez l’abonnement à distance comme consommateur, vous pouvez en principe vous rétracter dans les 14 jours suivant la conclusion du contrat. Envoyez via le <a href="/retractation">formulaire de rétractation</a> ou par courrier une déclaration claire avec votre nom, votre e-mail et la date de souscription. Exemple à adapter — Je vous notifie ma rétractation de l’abonnement Échappée belle souscrit le …, au nom de …, à la date du … . Un montant proportionnel au service déjà fourni peut être dû en cas de demande expresse d’exécution anticipée dans les conditions légales. L’hébergement touristique à dates déterminées ne bénéficie pas du délai légal de rétractation de 14 jours, conformément à l’article L. 221-28, 12° du Code de la consommation.'],
 ['Demande et règlement direct','Une demande de 1 à 90 nuits, sans engagement, expire après 48 heures au plus tard. Avant confirmation, l’hôte et le voyageur concluent directement un contrat écrit précisant le descriptif, les dates, le prix total, les taxes, les conditions d’annulation et les moyens de règlement. L’hôte enregistre ensuite leur accord dans Mes logements. Le voyageur règle directement l’hôte à l’arrivée, par exemple par carte sur son terminal, et demande un reçu. Le paiement sur place reste possible. Si le propriétaire active Stripe Connect, le voyageur peut régler par carte dans Mes voyages après confirmation et avant le jour d’arrivée. Le propriétaire reçoit le paiement sur son compte Stripe et supporte les frais Stripe applicables. Si le propriétaire a connecté un compte vendeur éligible et si PayPal a autorisé la plateforme, le voyageur peut aussi payer en euros depuis Mes voyages après confirmation et avant le jour d’arrivée. Le montant affiché est versé au propriétaire via PayPal. Vérifiez le contrat et le montant avant de payer. Ne payez jamais deux fois ni via un lien reçu par message. Ne communiquez jamais de données bancaires par messagerie.'],
 ['Acompte par carte','L’hôte peut proposer un acompte de 10 à 50 % par logement pour les nouvelles demandes. Le taux retenu lors de la demande, le montant de chaque versement, les conditions d’annulation et l’échéance doivent figurer dans le contrat écrit. Le voyageur peut aussi choisir le paiement intégral par carte si disponible ou sur place. Après confirmation, l’option acompte est accessible au moins 24 h avant le début du jour d’arrivée (UTC). Le solde est à régler manuellement dans Mes voyages avant l’arrivée, en ouvrant le paiement avant 23 h 28 UTC la veille et en le terminant avant minuit UTC. Il n’y a ni prélèvement ni annulation automatique. Si le délai est dépassé, contactez l’hôte pour convenir par écrit du règlement du seul solde.'],
 ['Annulation','Avant le jour d’arrivée, signalez toute annulation dans votre tableau de bord et à votre cocontractant. Les conditions du contrat écrit et les droits impératifs restent applicables. En cas de paiement par carte via Stripe ou par PayPal, le voyageur demande l’annulation par écrit à l’hôte et conserve une copie. Le propriétaire traite les remboursements selon le contrat via le prestataire concerné. Une annulation par l’hôte sur le site avant l’arrivée déclenche une demande de remboursement intégral du paiement en ligne. Les délais de crédit dépendent du prestataire.'],
 ['Messages, avis et modération','Utilisez la messagerie pour organiser le séjour. Le harcèlement, les discriminations, les faux avis et les annonces trompeuses sont interdits. Un voyageur peut déposer un seul avis par réservation confirmée après la fin du séjour. Les notes contribuent à la moyenne du logement. Une annonce peut être masquée ou retirée et un compte suspendu en cas de manquement. Vous pouvez signaler une difficulté ou contester une décision via le formulaire de contact.'],
 ['Réclamations et litiges','Contactez l’hôte pour les difficultés relatives au logement et Prenium Studio pour le fonctionnement du site ou la facturation de l’abonnement. Conservez votre référence de réservation. Pour un litige de consommation avec Prenium Studio portant sur son service, après une réclamation écrite préalable restée sans solution, vous pouvez saisir gratuitement le Centre de la Médiation de la Consommation de Conciliateurs de Justice (CM2C), dans l’année suivant votre réclamation. Déposez votre dossier sur <a href="https://www.cm2c.net/">www.cm2c.net</a> ou écrivez à CM2C, 14 rue Saint-Jean, 75017 Paris. Joignez la réclamation et les justificatifs utiles. Pour un litige avec un hébergeur professionnel concernant le séjour, consultez les coordonnées du médiateur désigné par cet hébergeur. Les droits impératifs et les voies de recours devant les juridictions compétentes restent ouverts.']
 ]},
 '/confidentialite':{label:'Confidentialité',title:'Politique de confidentialité',intro:'Version du 27 décembre 2026. Prenium Studio est responsable des traitements nécessaires au fonctionnement d’Échappée belle.',sections:[
 ['Responsable du traitement',publisherInfo],
 ['Compte et réservation','Pour exécuter le contrat ou préparer un séjour à votre demande, nous utilisons le nom, l’adresse e-mail, la version des conditions acceptées, une empreinte sécurisée du mot de passe, les annonces, les photos, les dates, le nombre de voyageurs et les échanges utiles. Sans les informations obligatoires, la fonction correspondante ne peut pas être fournie. La consultation du catalogue reste accessible sans compte. Pour toute question sur l’utilisation de vos données, consultez les coordonnées du responsable ci-dessus.'],
 ['Destinataires et visibilité','L’équipe autorisée gère les comptes et les demandes. Le nom de l’hôte, son statut, les coordonnées professionnelles déclarées, le numéro d’enregistrement, les photos, la description et les notes agrégées sont publics. Le statut de résidence principale et l’horodatage de la déclaration sont réservés à l’administration pour le contrôle des obligations légales et aux autorités habilitées sur demande légitime. Les participants au séjour accèdent aux échanges et aux informations nécessaires à sa gestion. Évitez les documents d’identité, coordonnées bancaires et informations sensibles dans les annonces et messages.'],
 ['Paiements et obligations légales','Stripe traite les abonnements et, si vous choisissez la carte, le montant, les dates et la référence du séjour pour exécuter le paiement. Stripe collecte directement les coordonnées bancaires et vérifie les propriétaires via Stripe Connect. Consultez la <a href="https://stripe.com/fr/privacy">politique de Stripe</a>. Sur place, aucune donnée bancaire du voyageur ne transite par le site. Si vous choisissez PayPal, la référence du séjour, le montant, la devise et l’identifiant marchand sont transmis à PayPal afin d’exécuter le paiement. La connexion du vendeur implique la vérification de son statut auprès de PayPal. Consultez la <a href="https://www.paypal.com/fr/legalhub/paypal/privacy-full">politique de PayPal</a>. Nous conservons les identifiants de transaction, montants, statuts et références de remboursement nécessaires à l’exécution du service, à la gestion des litiges et aux obligations comptables. Les formulaires bancaires sont hébergés par les prestataires. Consultez les politiques de <a href="https://stripe.com/fr/privacy">Stripe</a>.'],
 ['Confirmations par e-mail','Nous utilisons Google Apps Script et Gmail pour envoyer les confirmations liées à votre compte, à vos annonces, à vos séjours et à votre abonnement. Google reçoit votre adresse, le type d’événement et, en cas de résiliation, la date de fin. Ces envois servent à exécuter le service. Le délai de 30 jours concerne le journal du site et ne couvre pas les éventuelles copies conservées dans la messagerie. <a href="https://support.google.com/policies/answer/9581826?hl=en">Google</a> ne propose pas d’accord de sous-traitance pour la version grand public de Gmail utilisée ici.'],
 ['Formulaires et assistance','Pour répondre à une question, nous utilisons votre adresse et votre message dans notre intérêt légitime à assurer le suivi des demandes. Pour traiter une rétractation, nous utilisons aussi votre nom et la référence de votre abonnement au titre de nos obligations légales. Limitez votre message aux informations nécessaires. Vous pouvez aussi nous écrire aux coordonnées de l’éditeur.'],
 ['Copies de restauration','Trois copies de test de la base ont été créées les 26 et 27 décembre 2026 pour vérifier la restauration. Elles peuvent contenir des données présentes à ces dates. Elles sont distinctes de la base active et les suppressions courantes ne s’y répercutent pas automatiquement. Leur durée de conservation reste à fixer. Vous pouvez signaler une demande concernant ces copies directement au responsable du traitement.'],
 ['Hébergement et transferts','Le serveur Render est situé à Francfort, en Allemagne. Turso, service de Supabase, héberge la base de données des comptes, annonces, séjours, messages et formulaires. Le site utilise les polices de votre appareil et sert ses illustrations depuis son propre domaine. Le serveur récupère les illustrations auprès d’Unsplash sans lui transmettre votre adresse IP, vos cookies ou les informations de votre compte.'],
 ['Accès depuis des pays tiers','Les services techniques, la maintenance, les confirmations par Google et la facturation par Stripe et le paiement facultatif par PayPal peuvent impliquer un traitement hors de l’Espace économique européen, notamment aux États-Unis. Les coordonnées et contenus utiles à chaque service sont précisés ci-dessus. Une localisation européenne du serveur ne garantit pas que tous les accès restent dans l’EEE.'],
 ['Garanties et demandes de copie','Les accords de <a href="https://render.com/dpa">Render</a> et de <a href="https://stripe.com/en-fr/legal/dpa/faqs">Stripe</a> prévoient notamment des clauses contractuelles types pour certains transferts. Les <a href="https://supabase.com/terms">conditions de Supabase</a> excluent l’offre gratuite Turso que nous utilisons du champ de leur accord de traitement. Nous ne disposons pas de garantie contractuelle distincte vérifiée pour cette offre. Pour connaître les pays concernés et demander une copie des garanties applicables, écrivez à <a href="mailto:thomas.projet02@gmail.com">thomas.projet02@gmail.com</a>.'],
 ['Sécurité et mesure de fréquentation','Notre intérêt légitime à sécuriser et maintenir le service justifie le contrôle des tentatives de connexion et la gestion des incidents. Les compteurs de fréquentation enregistrent une date, une page et un total, sans identifiant individuel. Le tableau de bord présente les 30 derniers jours.'],
 ['Cookies et stockage local','Le cookie eb_session permet de rester connecté pendant 14 jours au maximum. La déconnexion le supprime. Le choix de langue est enregistré dans votre navigateur sous echappeebelle_locale jusqu’à modification ou effacement. Vous pouvez effacer ces données dans les réglages du navigateur. La session administrateur dure 30 minutes au maximum.'],
 ['Conservation','Les données de compte et de publication restent dans la base tant que le compte existe. Les demandes de fermeture et d’effacement sont traitées manuellement. Les déclarations de nuitées et de plafonds accompagnent l’annonce pour contrôler les limites locales. Les demandes de droits déposées depuis le tableau de bord rejoignent la boîte de contact. Les demandes de connexion vendeur non abouties expirent après sept jours et sont purgées quotidiennement. Le journal des confirmations est purgé après 30 jours et les sessions expirées sont nettoyées chaque jour. Les échanges et opérations nécessaires à une réservation, à une contestation ou à une obligation légale peuvent être conservés jusqu’à son règlement ou à l’expiration du délai applicable. Les pièces comptables doivent être archivées dix ans après la clôture de l’exercice. Les demandes envoyées par le formulaire sont conservées au maximum douze mois dans la boîte de contact.'],
 ['Vos droits','Vous pouvez demander l’accès, la rectification, l’effacement, la limitation, la portabilité lorsque celle-ci s’applique, ou vous opposer à un traitement fondé sur l’intérêt légitime. Depuis le tableau de bord, ouvrez Mes données pour exporter les données de votre compte ou déposer une demande. Vous pouvez aussi utiliser le <a href="/contact">formulaire de contact</a>. Les demandes sont traitées au titre de nos obligations légales. Nous répondons sous un mois. Une prolongation motivée pouvant atteindre deux mois supplémentaires vous est signalée dans le premier mois si la complexité ou le nombre des demandes le justifie. En cas de doute raisonnable, un justificatif adapté pourra être demandé. Vous pouvez aussi déposer une <a href="https://www.cnil.fr/fr/plaintes">réclamation auprès de la CNIL</a>.']
 ]},
 '/contact':{label:'Contact',title:'Contacter Prenium Studio',intro:'Pour une réclamation, une demande sur vos données ou un signalement, écrivez à l’équipe d’Échappée belle.',sections:[]}
};
legalPages['/retractation']={label:'Se rétracter du contrat',title:'Se rétracter du contrat',intro:'Cette démarche concerne l’abonnement hôte. Elle est distincte de la résiliation en fin de période et de l’annulation d’un hébergement.',sections:[]};
const withdrawalForm=`<form method="post" action="/contact"><input type="hidden" name="purpose" value="withdraw"><label>Nom et prénom<input required name="name" maxlength="100" autocomplete="name"></label><label>Adresse e-mail du compte pour la réponse<input required type="email" name="email" maxlength="254"></label><label>Date de souscription ou référence de l’abonnement<input required name="reference" maxlength="150"></label><p>Je vous notifie ma rétractation du contrat d’abonnement hôte Échappée belle identifié ci-dessus. Ces informations sont enregistrées dans Turso pour traiter ma demande pendant 12 mois au maximum. <a href="/confidentialite">Confidentialité</a></p><button>Confirmer la rétractation</button></form>`;
legalPages['/fonctionnement']={label:'Classement des annonces',title:'Comment sont classées les annonces ?',intro:'La recherche et la consultation sont gratuites pour les voyageurs. La publication est un service payant pour les hôtes.',sections:[
 ['Conditions de publication','Un abonnement de 10 € par mois, une déclaration de l’hôte et une validation par l’équipe sont nécessaires. Le paiement donne accès au service de publication sans garantir la mise en ligne.'],
 ['Ordre des résultats','Les annonces sont triées par date de dépôt, de la plus récente à la plus ancienne. Le texte de recherche filtre le titre, le lieu et la catégorie. La capacité déclarée et le type de séjour limitent les résultats. La date d’arrivée préremplit la demande. Les disponibilités sont vérifiées lors de la réservation.'],
 ['Relations commerciales','Le montant de l’abonnement est identique pour tous les hôtes. Aucun placement sponsorisé ne modifie cet ordre. La note est la moyenne des notes déposées après un séjour confirmé. Elle ne modifie pas le classement.'],
 ['Retrait et recours','Une annonce devient invisible en cas de fin d’abonnement, de suspension ou de retrait par la modération. Pour contester une décision, indiquez le logement et les motifs dans le formulaire de contact.'],
 ['Qui fournit le séjour ?','Le statut de particulier ou de professionnel est déclaré par le loueur. Si vous contractez avec un particulier, les règles de protection du consommateur applicables aux professionnels ne s’appliquent pas au contrat de location. Les obligations de Prenium Studio pour son propre service restent distinctes.']
]};
const legalLinks=Object.entries(legalPages).map(([p,g])=>`<a href="${p}">${g.label}</a>`).join(' ');
const contactForm=`<form method="post" action="/contact"><label>Votre e-mail<input required type="email" name="email" maxlength="254"></label><label>Votre demande<textarea required name="message" minlength="8" maxlength="2500" rows="6"></textarea></label><p>Votre adresse et votre message sont enregistrés dans Turso pour répondre à votre demande pendant 12 mois au maximum. Ne joignez aucun mot de passe ou renseignement bancaire. <a href="/confidentialite">Traitement des données et droits</a></p><button>Envoyer ma demande</button></form>`;
const guideLinks=Object.entries(guides).map(([path,g])=>`<a href="${path}">${g.label}</a>`).join(' ');
function hostInvite(){
  return `<section class="invite"><small>ÉCHAPPÉE BELLE &nbsp; / &nbsp; PROPRIÉTAIRES</small><h2>Faites partie des premiers hôtes</h2><p>Un gîte à la campagne, un appartement en bord de mer ou un chalet à louer ? Présentez votre logement aux voyageurs et échangez avec eux avant de confirmer chaque séjour.</p><strong>10 € par mois</strong><p>Abonnement propriétaire via Stripe, renouvelé chaque mois. Résiliation en ligne en fin de période payée. Publication après validation, sans garantie de réservation.</p><a class="start" href="/#publier">Commencer mon annonce →</a> <a href="/contact">Poser une question</a></section>
  <section class="spread"><h2>Vous connaissez un propriétaire ?</h2><p>Transmettez-lui cette page pour lui présenter les conditions de publication.</p><button id="native" hidden>Partager</button> <button id="copyLink">Copier le lien</button> <a href="mailto:?subject=Publier%20une%20location%20sur%20%C3%89chapp%C3%A9e%20belle&amp;body=La%20publication%20co%C3%BBte%2010%20%E2%82%AC%20par%20mois.%20https%3A%2F%2Fechappee-belle.onrender.com%2Fdevenir-hote">Par e-mail</a><p role="status" id="feedback"></p></section>
  <script>
  const link='https://echappee-belle.onrender.com/devenir-hote',notice=document.getElementById('feedback'),nativeButton=document.getElementById('native');
  document.getElementById('copyLink').onclick=async()=>{try{await navigator.clipboard.writeText(link);notice.textContent='Lien copié.'}catch{notice.textContent=link}};
  if(navigator.share){nativeButton.hidden=false;nativeButton.onclick=async()=>{try{await navigator.share({title:'Échappée belle',text:'Vous louez un logement de vacances ? Découvrez l’offre propriétaire à 10 € par mois.',url:link})}catch(e){if(e.name!=='AbortError')notice.textContent=link}}}
  </script>
  <section class="tool"><h2>Préparez votre annonce gratuitement</h2><p>Rédigez une première description sans compte. Rien n’est envoyé au site ni enregistré. Copiez le texte avant de quitter cette page.</p>
  <form id="draft" onsubmit="return false"><label>Type de logement<input name="kind" placeholder="Gîte avec jardin" maxlength="60"></label><label>Commune ou secteur<input name="town" placeholder="Baie de Somme" maxlength="90"></label><label>Nombre de voyageurs<input name="people" type="number" min="1" max="16" value="4"></label><label>Couchages et équipements<input name="beds" placeholder="Deux chambres, cuisine équipée, terrasse" maxlength="240"></label><label>Ce qui rend le lieu pratique<input name="plus" placeholder="Accès à la plage à pied en dix minutes" maxlength="240"></label><label>Prix par nuit en euros<input name="price" type="number" step="0.01" min="1" max="10000" placeholder="85"></label><label>Frais à prévoir<input name="fees" maxlength="180" placeholder="Ménage en supplément, 40 € par séjour"></label>
  <label>Votre texte à personnaliser<textarea rows="6" id="result"></textarea></label><button type="button" id="copyText">Copier mon texte</button> <span role="status" id="done"></span></form></section>
  <script>
  const draft=document.getElementById('draft'),out=document.getElementById('result'),done=document.getElementById('done');
  function buildDraft(){const v=Object.fromEntries(new FormData(draft));out.value=[(v.kind.trim()||'Mon logement')+(v.town.trim()?' · '+v.town.trim():'')+(v.people?' · '+v.people+' voyageur'+(v.people==='1'?'':'s'):''),v.beds.trim(),v.plus.trim(),v.price?'Tarif par nuit : '+v.price+' €':'',v.fees.trim()].filter(Boolean).join('\\n');done.textContent=''}
  draft.addEventListener('input',e=>{if(e.target!==out)buildDraft()});buildDraft();
  document.getElementById('copyText').onclick=async()=>{try{await navigator.clipboard.writeText(out.value);done.textContent='Texte copié.'}catch{out.select();done.textContent='Copiez le texte sélectionné.'}};
  </script>`;
}
function guideExtras(g,canonical){
  if(g.target==='outils')return `<style>.gridtools{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:0 18px}.gridtools input,#draft{width:100%;box-sizing:border-box}.tool button{margin:4px 8px 8px 0}.tool output{display:block;font-weight:700;line-height:1.55}.tool a{color:inherit;text-decoration:underline} @media print{nav,footer,button,main>a,main>.tool{display:none}}</style>
  <section class="tool"><h2>Simulateur de revenus et de rentabilité</h2>
  <p>Choisissez une période de 12 mois. Remplacez les chiffres d’exemple par vos prévisions. Le nombre de nuits est une hypothèse, à adapter aux règles locales.</p>
  <div class="gridtools" id="income">
  <label>Nuits louées par an<input type="number" min="0" max="366" required value="60"></label>
  <label>Prix moyen par nuit (€)<input type="number" min="0" max="100000" step="0.01" required value="95"></label>
  <label>Coût par nuit louée (€)<input type="number" min="0" max="100000" step="0.01" required value="15"></label>
  <label>Frais fixes annuels (€)<input type="number" min="0" max="10000000" step="0.01" required value="900"></label>
  <label>Coût du bien et travaux (€)<input type="number" min="0" max="1000000000" step="0.01" required value="150000"></label></div>
  <output id="report" aria-live="polite"></output><p>Recettes = nuits × prix moyen. Le solde déduit les coûts par nuit et les frais fixes, abonnement compris si vous l’ajoutez. Rendement indicatif = solde ÷ coût du bien. Hors financement et fiscalité.</p></section>
  <section class="tool"><h2>Générateur de description d’annonce</h2><p>Précisez les éléments que vous pouvez vérifier. Gardez votre adresse exacte pour les échanges privés.</p>
  <div id="copyfields" class="gridtools"><label>Type de logement<input maxlength="60" placeholder="Gîte"></label><label>Commune<input maxlength="80" placeholder="Tupigny"></label><label>Capacité<input type="number" min="1" max="1000" required placeholder="4"></label><label>Couchages<input maxlength="150" placeholder="Un lit double et deux lits simples"></label><label>Points forts<input maxlength="220" placeholder="Jardin clos, terrasse"></label><label>À savoir<input maxlength="220" placeholder="Chambres à l’étage"></label></div>
  <label>Votre texte modifiable<textarea id="draft" rows="6" placeholder="Indiquez le type, la commune et la capacité pour commencer."></textarea></label>
  <button type="button" id="generate">Générer le texte</button><button type="button" id="savecopy">Télécharger le texte</button><output id="notice" role="status"></output></section>
  <section class="tool"><h2>Modèle d’inventaire à télécharger</h2><p>Ouvrez le fichier CSV dans un tableur. Adaptez les exemples à votre logement avant de l’imprimer.</p><button id="stock" type="button">Télécharger l’inventaire (.csv)</button><button type="button" id="printguide">Imprimer le guide</button></section>
  <script>
  const byId=id=>document.getElementById(id),inputs=[...document.querySelectorAll('#income input')],fields=[...document.querySelectorAll('#copyfields input')];
  function updateIncome(){
    const report=byId('report');
    if(!inputs.every(x=>x.checkValidity())){report.textContent='Vérifiez chaque montant et indiquez entre 0 et 366 nuits entières.';return}
    const [n,p,c,f,b]=inputs.map((x,i)=>i?Math.round(x.valueAsNumber*100):x.valueAsNumber);
    const gross=n*p,net=gross-n*c-f,eur=cents=>(cents/100).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
    report.textContent='Recettes : '+eur(gross)+' · Solde : '+eur(net)+' · Rendement : '+(b?(net/b).toLocaleString('fr-FR',{style:'percent',minimumFractionDigits:2}):'non calculé (coût du bien nul)');
  }
  inputs.forEach(i=>i.addEventListener('input',updateIncome));updateIncome();
  function saveFile(name,type,content){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type:type+';charset=utf-8'}));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}
  byId('generate').onclick=()=>{
    const [kind,city,n,beds,pros,note]=fields.map(x=>x.value.trim()),msg=byId('notice');
    if(!kind||!city||!fields[2].checkValidity()){msg.textContent='Vérifiez le logement, la commune et la capacité entière.';return}
    byId('draft').value=[kind+' à '+city+' pour '+Number(n)+' '+(Number(n)===1?'personne':'personnes'),beds&&'Couchages : '+beds,pros&&'Sur place : '+pros,note&&'À savoir : '+note,'Pour vérifier les disponibilités, précisez vos dates et le nombre de voyageurs.'].filter(Boolean).join(String.fromCharCode(10,10));msg.textContent='Brouillon créé. Relisez-le avant de le partager.';
  };
  byId('savecopy').onclick=()=>{const v=byId('draft').value;if(v.trim())saveFile('annonce.txt','text/plain',v);else byId('notice').textContent='Rédigez ou générez votre annonce avant le téléchargement.'};
  byId('stock').onclick=()=>saveFile('inventaire.csv','text/csv',String.fromCharCode(65279)+['Pièce;Équipement;Quantité;État à l’arrivée;État au départ;Observations','Entrée;Clés;;;;','Séjour;Canapé;;;;','Cuisine;Vaisselle;;;;','Cuisine;Réfrigérateur;;;;','Chambre;Literie;;;;','Salle de bains;Serviettes;;;;','Extérieur;Mobilier;;;;'].join(String.fromCharCode(13,10)));
  byId('printguide').onclick=()=>window.print();
  </script>`;
  if(g.target==='comparateur')return `<section class="tool"><h2>Simuler mes frais de diffusion</h2>
  <p>Exemple modifiable. Utilisez le montant brut des réservations sur toute la période choisie. Le taux proposé est fictif.</p>
  <div id="budget"><label>Réservations sur la période (€)<input id="volume" type="number" min="0" max="10000000" step="0.01" value="1200" required></label>
  <label>Mois d’abonnement<input id="duration" type="number" min="1" max="12" value="3" required></label>
  <label>Commission à comparer (%)<input id="rate" type="number" min="0" max="100" step="0.01" value="5" required></label>
  <p aria-live="polite" id="estimate"></p></div><small>Hors autres frais. Vos chiffres restent dans cette page.</small>
  <script>
  const inputs=[...document.querySelectorAll('#budget input')],out=document.getElementById('estimate');
  function estimateCosts(){
    if(!inputs.every(i=>i.checkValidity())){out.textContent='Vérifiez les montants, la durée de 1 à 12 mois et le taux de 0 à 100 %.';return}
    const [sum,months,rate]=inputs.map(i=>i.valueAsNumber),fixed=1000*months,fee=Math.round(Math.round(sum*100)*Math.round(rate*100)/10000);
    const euro=n=>(n/100).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
    out.textContent='Forfait Échappée belle : '+euro(fixed)+' · Commission : '+euro(fee)+'. '+(fee===fixed?'Coût identique.':(fee>fixed?'Le forfait':'La commission')+' coûte '+euro(Math.abs(fee-fixed))+' de moins.');
  }
  inputs.forEach(i=>i.addEventListener('input',estimateCosts));estimateCosts();
  </script></section>`;

  if(!g.target)return '';
  const traveller=g.target==='sejours';
  const fields=(key,caption,night,extra)=>`<fieldset><legend>${caption}</legend><label>Prix par nuit (€)<input type="number" name="p${key}" required min="0" max="100000" step="0.01" value="${night}"></label><label>Frais du séjour (€)<input type="number" name="f${key}" required min="0" max="100000" step="0.01" value="${extra}"></label><output id="sum${key}"></output></fieldset>`;
  return traveller?`<section class="tool"><h2>Quelle location revient le moins cher ?</h2><p>Modifiez les deux exemples. Ajoutez le ménage, le linge, les taxes et les autres frais obligatoires au prix des nuits. Laissez de côté la caution remboursable.</p>
  <form id="cost" onsubmit="return false"><label>Nombre de nuits<input type="number" min="1" max="90" value="3" name="n" required></label>
  <div class="pair">${fields('A','Location A',80,65)}${fields('B','Location B',95,10)}</div>
  <strong id="comparison" aria-live="polite"></strong><small>Calcul indicatif sur votre appareil. Ces exemples ne correspondent pas à des annonces.</small></form>
  <script>const f=document.querySelector('#cost'),result=document.querySelector('#comparison'),euros=c=>(c/100).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
  function compare(){const valid=f.checkValidity(),totals=['A','B'].map(k=>{const cents=Math.round(f.elements['p'+k].valueAsNumber*100)*f.elements.n.valueAsNumber+Math.round(f.elements['f'+k].valueAsNumber*100);document.getElementById('sum'+k).textContent=valid?euros(cents):'—';return cents});const delta=totals[0]-totals[1];result.textContent=!valid?'Vérifiez les tarifs et les dates (1 à 90 nuits).':delta===0?'Les deux séjours coûtent le même prix.':'La location '+(delta<0?'A':'B')+' coûte '+euros(Math.abs(delta))+' de moins.'}
  f.addEventListener('input',compare);compare()</script></section>`:
  `<section class="tool"><h2>Votre annonce est-elle prête ?</h2><p>Cochez les éléments déjà préparés. Cette liste reste sur votre appareil jusqu’à la fermeture de la page.</p>
  <div id="ready">${['J’ai vérifié les formalités applicables auprès de ma mairie.','Je connais le nombre de personnes et les couchages disponibles.','Mes photos montrent les espaces réellement accessibles.','J’ai détaillé les frais, le prix à la nuit et les conditions d’annulation.','J’ai préparé le contrat écrit et les informations d’arrivée.'].map(t=>'<label><input type="checkbox"> '+t+'</label>').join('')}</div>
  <strong id="progress" aria-live="polite">0 sur 5 éléments préparés</strong>
  <script>const list=document.querySelector('#ready');list.addEventListener('change',()=>{document.querySelector('#progress').textContent=list.querySelectorAll(':checked').length+' sur 5 éléments préparés'})</script></section>`;
}
function guidePage(g,canonical){
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${g.title} | Échappée belle</title><link rel="canonical" href="${canonical}"><meta name="description" content="${g.intro}">
${g.target?`<meta name="robots" content="index,follow,max-image-preview:large"><meta property="og:title" content="${g.title}"><meta property="og:url" content="${canonical}"><meta property="og:type" content="website"><meta property="og:image" content="https://echappee-belle.onrender.com/illustrations/0.jpg"><meta name="twitter:card" content="summary_large_image"><meta property="og:description" content="${g.intro}"><script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Échappée belle',item:'https://echappee-belle.onrender.com/'},{'@type':'ListItem',position:2,name:g.title,item:canonical}]})}</script>`:''}
<style>.invite{padding:clamp(20px,4vw,36px);background:#163c46;color:white;border-radius:20px}.invite h2{margin:12px 0;font-size:30px}.invite strong{font-size:26px;color:#c5f6db}.invite a{color:white}.invite .start{display:inline-block;background:#d8eee2;color:#163c46;border-radius:28px;padding:12px 18px;text-decoration:none;margin:5px 12px 5px 0}.invite small{letter-spacing:.1em;color:#d8eee2}.spread button{font-size:15px;margin:0 6px 6px 0;padding:10px 16px}.spread{overflow-wrap:anywhere}#draft input{max-width:none}#draft textarea{min-height:145px}.tool{background:#e2f1e9;padding:clamp(16px,4vw,32px);border-radius:20px;margin-top:30px}.tool h2{margin:0}.tool label,.tool small{display:block;font-size:15px}.tool small{margin-top:8px}.tool input{max-width:15em}.pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(205px,100%),1fr));gap:14px}.pair fieldset{min-width:0;background:white;border:0;border-radius:14px;padding:18px;margin:0}.pair legend{background:#126861;color:white;border-radius:20px;padding:4px 14px}.pair output{font-size:24px;font-weight:750}.tool strong{display:block;margin-top:18px}#ready label{display:flex;align-items:flex-start;gap:12px;padding:10px 0;border-bottom:1px solid #bfdad0;cursor:pointer}#ready input{flex:none;width:18px;height:18px;margin:4px 0;accent-color:#126861}body{max-width:740px;margin:auto;padding:5vw 6vw;background:#f4f8f6;color:#163c46;font:17px/1.65 system-ui}a{color:#126861;font-weight:650}nav{display:flex;flex-wrap:wrap;gap:1em;font-size:14px;border-bottom:1px solid #cddfda;padding-bottom:20px}nav a:first-child{margin-right:auto;font-size:19px;text-decoration:none}h1{font-size:clamp(36px,6vw,62px);letter-spacing:-.055em;line-height:1.06;margin-bottom:16px}main>p{font-size:20px;color:#37625e}h2{font-size:22px;line-height:1.25;margin:32px 0 0}section p{margin-top:8px}input,textarea{width:100%;display:block;font:inherit;box-sizing:border-box;padding:12px;border:1px solid #9dbab4;border-radius:10px;margin:6px 0 20px}button{background:#167b76;color:white;border:0;border-radius:20px;padding:12px 24px;font:inherit;cursor:pointer}footer{margin-top:42px;border-top:1px solid #cddfda;padding:24px 0;display:flex;flex-wrap:wrap;gap:16px}main>a{display:inline-block;margin:16px 0;padding:13px 22px;color:white;background:#167b76;border-radius:28px;text-decoration:none}</style></head>
<body><nav><a href="/">↗ Échappée belle</a>${guideLinks}</nav><main><h1>${g.title}</h1><p>${g.intro}</p>${g.target==='hotes'?hostInvite():''}${guideExtras(g,canonical)}
${g.sections.map(([title,body])=>`<section><h2>${title}</h2><p>${body}</p></section>`).join('')}
${g===legalPages['/retractation']?withdrawalForm:g===legalPages['/contact']?contactForm:g.target?`<a href="${['comparateur','outils'].includes(g.target)?'/devenir-hote':'/#'+(g.target==='hotes'?'publier':g.target)}">${g.action} ↗</a>`:'<a href="/contact">Contacter l’équipe ↗</a>'}</main><footer>${legalLinks}</footer></body></html>`;
}

await db.exec(`
CREATE TABLE IF NOT EXISTS suspended(user_id TEXT PRIMARY KEY, since TEXT);
CREATE TABLE IF NOT EXISTS homepage(id INTEGER PRIMARY KEY, title TEXT, intro TEXT, host TEXT);
CREATE TABLE IF NOT EXISTS enquiries(id TEXT PRIMARY KEY,email TEXT,message TEXT,created_at TEXT);
CREATE TABLE IF NOT EXISTS views(day TEXT, path TEXT, hits INTEGER, PRIMARY KEY(day,path));
`);
await db.exec('CREATE TABLE IF NOT EXISTS admin_identity(id INTEGER PRIMARY KEY CHECK(id=1),email TEXT NOT NULL,salt TEXT NOT NULL,digest TEXT NOT NULL)');
// Transactional outbox. The mail worker has no access to account credentials or the rest of the database.
const mailKey=process.env.EB_MAIL_WORKER||'';
const mailUrl='https://echappee-belle.onrender.com/';
await db.exec(`
CREATE TABLE IF NOT EXISTS mail_outbox(
 id INTEGER PRIMARY KEY,user_id TEXT NOT NULL,kind TEXT NOT NULL,ref TEXT NOT NULL,
 created INTEGER DEFAULT (unixepoch()), available INTEGER DEFAULT (unixepoch()), attempts INTEGER DEFAULT 0,
 lease TEXT,sent INTEGER, UNIQUE(user_id,kind,ref)
);
CREATE INDEX IF NOT EXISTS mail_due ON mail_outbox(sent,available);
CREATE TABLE IF NOT EXISTS mail_worker_state(id INTEGER PRIMARY KEY, last_seen INTEGER);
`);
await db.prepare('DROP TRIGGER IF EXISTS eb_mail_activated').run();
for(const [kind,event,uid,ref,when] of [
 ['account','INSERT ON users','NEW.id','NEW.id','1'],
 ['listing','INSERT ON listings','NEW.owner_id','NEW.id',"NEW.status='pending'"],
 ['approved','UPDATE OF status ON listings','NEW.owner_id','NEW.id',"NEW.status='active' AND OLD.status<>'active'"],
 ['subscribed','INSERT ON subscriptions','NEW.user_id','NEW.paypal_id',"NEW.status='active' AND NEW.paypal_id LIKE 'sub_%'"],
 ['activated','UPDATE OF status ON subscriptions','NEW.user_id','NEW.paypal_id',"NEW.status='active' AND OLD.status NOT IN ('active','past_due','unpaid') AND NEW.paypal_id LIKE 'sub_%'"],
 ['overdue','UPDATE OF status ON subscriptions','NEW.user_id',"NEW.paypal_id||':'||NEW.updated_at","NEW.status IN ('past_due','unpaid') AND OLD.status NOT IN ('past_due','unpaid') AND NEW.paypal_id LIKE 'sub_%'"],
 ['overdue','INSERT ON subscriptions','NEW.user_id',"NEW.paypal_id||':'||NEW.updated_at","NEW.status IN ('past_due','unpaid') AND NEW.paypal_id LIKE 'sub_%'"],
 ['restored','UPDATE OF status ON subscriptions','NEW.user_id',"NEW.paypal_id||':'||NEW.updated_at","NEW.status='active' AND OLD.status IN ('past_due','unpaid') AND NEW.paypal_id LIKE 'sub_%'"],
 ['ended','UPDATE OF status ON subscriptions','NEW.user_id','NEW.paypal_id',"NEW.status IN ('canceled','cancelled') AND NEW.status<>OLD.status AND NEW.paypal_id LIKE 'sub_%'"],
 ...['guest','owner'].flatMap(role=>[
   [role+'_deposit','UPDATE OF deposit_id ON bookings','NEW.'+role+'_id','NEW.id',"NEW.deposit_id IS NOT NULL AND OLD.deposit_id IS NULL"],
   [role+'_paid','UPDATE OF capture_id ON bookings','NEW.'+role+'_id','NEW.id',"NEW.capture_id IS NOT NULL AND OLD.capture_id IS NULL"],
   [role+'_requested','INSERT ON bookings','NEW.'+role+'_id','NEW.id',"NEW.status='pending' AND NEW.paypal_order_id IS NULL"],
   [role+'_withdrawn','UPDATE OF status ON bookings','NEW.'+role+'_id','NEW.id',"OLD.status='pending' AND NEW.status IN ('cancelled','expired') AND NEW.paypal_order_id IS NULL"]
 ]),
 ...['guest','owner'].flatMap(role=>['confirmed','cancelled'].map(status=>[role+'_'+status,'UPDATE OF status ON bookings','NEW.'+role+'_id','NEW.id',"NEW.status='"+status+"' AND OLD.status='"+(status==='confirmed'?'pending':'confirmed')+"'"]))
]){
 await db.prepare(`CREATE TRIGGER IF NOT EXISTS eb_mail_${kind}${kind==="activated"?"_v2":kind==="overdue"&&event.startsWith("INSERT")?"_insert":""} AFTER ${event} WHEN ${when}
 BEGIN INSERT OR IGNORE INTO mail_outbox(user_id,kind,ref) VALUES(${uid},'${kind}',${ref}); END`).run();
}
const mailTexts={
 account:['Compte créé','Votre compte Échappée belle a été créé. Vous pouvez maintenant vous connecter et retrouver vos séjours. Si vous n’êtes pas à l’origine de cette inscription, contactez-nous.'],
 listing:['Annonce reçue','Votre annonce a été enregistrée. Elle doit être validée avant sa publication.'],
 approved:['Annonce validée','Votre annonce est validée. Elle est visible tant que votre abonnement et votre compte sont actifs.'],
 subscribed:['Abonnement activé','Votre abonnement hôte à 10 € par mois est actif. Il se renouvelle tous les mois. Vous pouvez demander sa résiliation depuis votre espace pour la fin de la période payée.'],
 ending:['Résiliation enregistrée','Votre demande de résiliation a été enregistrée par Stripe. La publication reste accessible jusqu’à la fin de la période payée.'],
 ended:['Abonnement terminé','Votre abonnement hôte est terminé. Vos annonces nécessitent un abonnement actif pour être visibles.']
};
function endNotice(ts){
 const date=new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeStyle:'short',timeZone:'Europe/Paris'}).format(new Date(ts*1000));
 return 'Résiliation enregistrée. Fin effective de votre abonnement le '+date+' (heure de Paris). À cette date, vos annonces ne seront plus visibles et le renouvellement automatique cessera.';
}
async function scheduleEnd(user,sub){
 const result=await stripe('subscriptions/'+sub,{cancel_at_period_end:'true'});
 if(!result.cancel_at_period_end)throw fail(409,'Résiliation non confirmée.');
 const ts=result.cancel_at||result.current_period_end||result.items?.data?.[0]?.current_period_end;
 if(!Number.isSafeInteger(ts)||ts<1)throw fail(502,'Résiliation enregistrée chez Stripe, date indisponible. Réessayez ou contactez le support.');
 const message=endNotice(ts);
 await db.prepare("INSERT OR IGNORE INTO mail_outbox(user_id,kind,ref) VALUES(?,'ending',?)").run(user,sub+':'+ts);
 return {message,effectiveAt:new Date(ts*1000).toISOString()};
}
async function billingNotice(row){
 const [id]=row.ref.split(':');
 if(!/^sub_[a-zA-Z0-9]+$/.test(id))return null;
 const due=row.kind==='overdue';
 const current=await db.prepare("SELECT status FROM subscriptions WHERE user_id=? AND paypal_id=?").get(row.user_id,id);
 const eligible=status=>due?['past_due','unpaid'].includes(status):status==='active';
 if(!eligible(current?.status))return null;
 const newer=await db.prepare("SELECT 1 FROM mail_outbox WHERE user_id=? AND kind IN ('overdue','restored') AND instr(ref,?)=1 AND id>? LIMIT 1").get(row.user_id,id+':',row.id);
 if(newer)return null;
 // Only use the latest invoice returned with the owner's own subscription.
 const sub=await stripe('subscriptions/'+id+'?expand[]=latest_invoice');
 if(sub.id!==id||sub.livemode!==/^[sr]k_live_/.test(process.env.STRIPE_SECRET_KEY)||!eligible(sub.status))return null;
 monthly(sub.items);
 const bill=sub.latest_invoice;
 if(!bill?.id||!sub.customer||bill.customer!==sub.customer||bill.livemode!==sub.livemode)throw fail(502,'Facture indisponible.');
 const linked=bill.parent?.subscription_details?.subscription||bill.subscription;
 if(linked&&linked!==id)return null;
 if(due){
   if(bill.amount_remaining===0||['paid','void'].includes(bill.status))return null;
   if(bill.currency!=='eur'||bill.amount_remaining!==1000||bill.status&&bill.status!=='open')
     return ['Vérifiez votre abonnement propriétaire','Votre abonnement à 10 € par mois est en attente de règlement. Contactez-nous pour vérifier le solde de votre facture avant tout paiement.'];
   if(!URL.canParse(bill.hosted_invoice_url))throw fail(502,'Lien Stripe indisponible.');
   const url=new URL(bill.hosted_invoice_url);
   if(url.origin!=='https://invoice.stripe.com'||url.username||url.password||!url.pathname.startsWith('/i/'))throw fail(502,'Lien Stripe indisponible.');
   const hidden=await subscriptionStatus(row.user_id)!=='active';
   return ['Abonnement propriétaire — 10 € à régulariser','Le paiement de votre abonnement mensuel de 10 € a échoué.'+(hidden?' Vos annonces sont temporairement masquées. Elles restent enregistrées.':'')+'\n\nPour régler la facture de 10 € sur Stripe, ouvrez ce lien personnel sans le partager.\n'+url.href+'\n\nVous n’avez pas besoin de souscrire un nouvel abonnement. Une fois le paiement confirmé, vos annonces approuvées et éligibles redeviendront visibles automatiquement. Si vous avez déjà réglé cette facture, ignorez ce message.'];
 }
 if(bill.amount_remaining!==0||!(bill.amount_paid>0)||bill.status&&bill.status!=='paid')return null;
 const visible=await db.prepare("SELECT count(*) AS n "+visibleListings+" AND l.owner_id=?").get(row.user_id);
 const n=Number(visible.n);
 const result=n===0?'Aucune annonce n’est actuellement visible. Consultez le statut de vos annonces dans votre espace propriétaire.':n===1?'Une annonce est de nouveau visible sur Échappée belle.':n+' annonces sont de nouveau visibles sur Échappée belle.';
 return [n?'Paiement confirmé — '+(n===1?'annonce réactivée':'annonces réactivées'):'Abonnement régularisé','Nous avons reçu votre règlement. Votre abonnement à 10 € par mois est de nouveau actif. '+result];
}
async function mailContent(row){
 if(row.kind==='overdue'||row.kind==='restored'){
   const notice=await billingNotice(row);
   if(!notice)return null;
   return {to:row.email,subject:'Échappée belle — '+notice[0],body:'Bonjour,\n\n'+notice[1]+'\n\nMon espace : '+mailUrl+'\nContact : '+mailUrl+'contact\n\nÉchappée belle · Prenium Studio'};
 }
 let content=mailTexts[row.kind==='activated'?'subscribed':row.kind];
 if(row.kind==='ending'&&/:\d+$/.test(row.ref))content=['Résiliation enregistrée',endNotice(Number(row.ref.split(':').pop()))];
 if(!content){
   const b=await db.prepare('SELECT starts_on,ends_on,total_cents,refund_cents,deposit_pct,capture_id,status FROM bookings WHERE id=? AND (guest_id=? OR owner_id=?)').get(row.ref,row.user_id,row.user_id);
   if(!b)return null;
   const cancelled=row.kind.endsWith('_cancelled'),host=row.kind.startsWith('owner_');
   if(![b.starts_on,b.ends_on].every(date=>/^\d{4}-\d{2}-\d{2}$/.test(date)))return null;
   if(row.kind.endsWith('_deposit')){
     if(b.capture_id||b.status!=='confirmed')return null;
     const part=depositAmount(b),deadline=new Date(Date.parse(b.starts_on)-86400000).toISOString().slice(0,10);
     content=['Acompte reçu · '+(part/100).toFixed(2)+' €','Séjour du '+b.starts_on+' au '+b.ends_on+'. Solde : '+((b.total_cents-part)/100).toFixed(2)+' €. '+(host?'Le voyageur règle le solde':'Réglez le solde')+' par carte dans Mes voyages au plus tard le '+deadline+' avant 23 h 28 UTC. Aucun prélèvement automatique. Ne payez jamais par lien reçu en messagerie.'];
   }else{
   const period='Les détails sont disponibles dans votre tableau de bord.';
   const request=row.kind.endsWith('_requested'),closed=cancelled||row.kind.endsWith('_withdrawn');
   const paid=row.kind.endsWith('_paid');
   content=[paid?'Paiement du séjour confirmé':closed?'Séjour annulé ou demande expirée':request?(host?'Nouvelle demande de séjour':'Demande envoyée'):'Séjour confirmé',period+'\n'+(paid?'Ne réglez pas le séjour une seconde fois.':closed?'Consultez votre accord écrit.':request?'Demande sans engagement valable au maximum 48 heures. Convenez des conditions par écrit avant confirmation.':'Règlement à l’arrivée ou en ligne si disponible dans Mes voyages. Ne suivez aucun lien de paiement reçu par message.')];
   }
 }
 return {to:row.email,subject:'Échappée belle — '+content[0],body:'Bonjour,\n\n'+content[1]+'\n\nMon espace : '+mailUrl+'\nConditions : '+mailUrl+'cgu\nContact : '+mailUrl+'contact\n\nÉchappée belle · Prenium Studio'};
}
async function mailWorker(req,res){
 const auth=req.headers.authorization||'';
 if(req.method!=='POST'||mailKey.length!==64||!timingSafeEqual(Buffer.from(hash(auth)),Buffer.from(hash('Bearer '+mailKey))))throw fail(403,'Accès refusé.');
 const {action,id,lease}=await body(req);
 if(action==='test')return json(res,200,{to:process.env.EB_MAIL_TEST_TO,subject:'Échappée belle — Test des confirmations',body:'Ce message de test vérifie l’envoi des confirmations automatiques depuis votre compte professionnel. Aucun paiement ni réservation.'});
 if(action==='ack'){
   const result=await db.prepare('UPDATE mail_outbox SET sent=unixepoch(),lease=NULL WHERE id=? AND lease=? AND sent IS NULL').run(id,lease);
   return json(res,200,{ok:!!result.changes});
 }
 if(action!=='next')throw fail(400,'Commande inconnue.');
 await db.prepare('INSERT OR REPLACE INTO mail_worker_state VALUES(1,unixepoch())').run();
 for(let scan=0;scan<5;scan++){
 const claim=randomBytes(16).toString('hex');
 const item=await db.prepare(`UPDATE mail_outbox SET lease=?,available=unixepoch()+1800,attempts=attempts+1 WHERE id=(
 SELECT id FROM mail_outbox WHERE sent IS NULL AND attempts<4 AND available<=unixepoch() AND created>unixepoch()-172800
 ORDER BY (kind='photo_threat') DESC,(kind='account'),id LIMIT 1) RETURNING id,user_id,kind,ref,created`).get(claim);
 if(!item)return json(res,200,{empty:true});
 if(item.kind==='photo_threat'&&item.user_id==='system:photo'){
   return json(res,200,{id:item.id,lease:claim,to:'thomas.projet02@gmail.com',
     subject:'Échappée belle — Photo suspecte bloquée',
     body:'Première détection le '+new Date(Number(item.created)*1000).toISOString()+' (UTC). Une ou plusieurs photos suspectes ont été refusées avant enregistrement. Les alertes sont regroupées par tranche de 15 minutes. Un faux positif reste possible. Aucun fichier joint.'});
 }
 const user=await db.prepare('SELECT email FROM users WHERE id=?').get(item.user_id);
 if(!user||!/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/.test(user.email))return json(res,200,{empty:true});
 const message=await mailContent({...item,email:user.email});
 if(!message&&(['overdue','restored'].includes(item.kind)||item.kind.endsWith('_deposit'))){
   await db.prepare('UPDATE mail_outbox SET attempts=4,lease=NULL WHERE id=? AND lease=?').run(item.id,claim);
   continue;
 }
 return json(res,200,message?{...message,id:item.id,lease:claim}:{empty:true});
 }
 return json(res,200,{empty:true});
}

async function cleanRecords(){
 await db.prepare('DELETE FROM seller_onboarding WHERE expires_at<?').run(Date.now());
 await db.prepare('DELETE FROM mail_outbox WHERE created<unixepoch()-2592000').run();
 await db.prepare("DELETE FROM enquiries WHERE created_at<strftime('%Y-%m-%dT%H:%M:%fZ','now','-12 months')").run();
 await db.prepare('DELETE FROM sessions WHERE expires_at<?').run(Date.now());
}
await cleanRecords();
setInterval(()=>cleanRecords().catch(()=>console.warn('Nettoyage à reprendre')),86400000).unref();
const adminSessions=new Map();
let loginAttempts=[];
const adminDigest=async(password,salt)=>Buffer.from(await scrypt(password,salt,64,{N:131072,r:8,p:1,maxmem:192*1024*1024}));
let checkingPassword=false;
const adminKey=process.env.EB_ADMIN_KEY||'';
const adminPages=['/',...Object.keys(guides)];
const escapeCopy=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
async function supportThread(userId, before, message, staff) {
  const who=await db.prepare("SELECT u.name FROM users u LEFT JOIN suspended s ON u.id=s.user_id WHERE u.id=? AND s.user_id IS NULL").get(userId);
  if(!who)throw fail(404,'Compte indisponible.');
  if(message!==undefined){
    if(typeof message!=='string'||!message.trim()||message.length>4000)throw fail(400,'Saisissez entre 1 et 4 000 caractères.');
    await db.prepare('INSERT INTO support_chat(user_id,staff,body,created_at) VALUES(?,?,?,?)').run(userId,staff?1:0,message.trim(),nowIso());
    return {sent:true};
  }
  if(!Number.isSafeInteger(before)||before<0)throw fail(400,'Page invalide.');
  const rows=await db.prepare('SELECT seq,staff,body,created_at FROM support_chat WHERE user_id=? AND (?=0 OR seq<?) ORDER BY seq DESC LIMIT 51').all(userId,before,before);
  return {name:who.name,items:rows.slice(0,50).reverse(),older:rows.length>50};
}

async function adminRoute(req,res,path){
  res.setHeader('X-Robots-Tag','noindex, nofollow');
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Referrer-Policy','no-referrer');
  if(path==='/admin' && req.method==='GET'){
    const nonce=randomBytes(20).toString('hex');
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; img-src 'self' data:; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
    return res.end(adminHtml.replace('NONCE_TOKEN',nonce));
  }
  if(req.method!=='POST'||req.headers.origin!==new URL(BASE_URL).origin||req.headers['content-type']!=='application/json')throw fail(403,'Requête refusée.');
  const ok=value=>json(res,200,value);
  for(const [k,t] of adminSessions)if(t.expires<=Date.now())adminSessions.delete(k);
  if(path==='/admin/login'){
    const {key,email,password}=await body(req);
    const recovery=typeof key==='string' && adminKey.length>=40 && timingSafeEqual(Buffer.from(hash(key)),Buffer.from(hash(adminKey)));
    if(!recovery){
      const denied=()=>fail(401,'Adresse ou mot de passe incorrect.');
      if(typeof email!=='string'||typeof password!=='string'||password.length>200||!password)throw denied();
      const now=Date.now();
      loginAttempts=loginAttempts.filter(t=>now-t<300000);
      if(checkingPassword||loginAttempts.length>=8)throw fail(429,'Trop de tentatives. Réessayez dans cinq minutes.');
      loginAttempts.push(now);
      checkingPassword=true;
      try{
        const account=await db.prepare('SELECT * FROM admin_identity WHERE id=1').get();
        const digest=await adminDigest(password,account?.salt||randomBytes(16).toString('hex'));
        if(!account||!timingSafeEqual(digest,Buffer.from(account.digest,'hex'))||email.trim().toLowerCase()!==account.email)throw denied();
        loginAttempts=[];
      }finally{checkingPassword=false}
    }
    const token=randomBytes(32).toString('hex');
    adminSessions.set(hash(token),{expires:Date.now()+1800000,recovery});
    return ok({token,recovery});
  }
  const session=hash((req.headers.authorization||'').replace(/^Bearer /,''));
  if(!adminSessions.has(session))throw fail(401,'Reconnectez-vous.');
  if(path==='/admin/password'){
    const access=adminSessions.get(session);
    if(!access.recovery)throw fail(403,'La clé de secours est requise.');
    const {email,password}=await body(req);
    if(typeof email!=='string'||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())||typeof password!=='string'||password.trim().length<15||password.length>200||password===adminKey)throw fail(400,'Vérifiez votre adresse et choisissez un mot de passe distinct de 15 à 200 caractères.');
    const salt=randomBytes(24).toString('hex');
    const digest=await adminDigest(password,salt);
    if(adminSessions.get(session)!==access||access.expires<=Date.now())throw fail(401,'Session expirée.');
    await db.prepare('INSERT OR REPLACE INTO admin_identity VALUES(1,?,?,?)').run(email.trim().toLowerCase(),salt,digest.toString('hex'));
    adminSessions.clear();loginAttempts=[];
    const token=randomBytes(32).toString('hex');
    adminSessions.set(hash(token),{expires:Date.now()+1800000,recovery:false});
    return ok({token});
  }
  if(path==='/admin/logout'){adminSessions.delete(session);return ok({});}
  const {tab,id,action,title,intro,host,page,before=0,message}=await body(req);
  if(path==='/admin/support'){
    if(typeof id!=='string'||!id)throw fail(400,'Compte requis.');
    return ok(await supportThread(id,before,message,true));
  }
  if(path==='/admin/save'){
    if(action==='copy'){
      const fields=[title,intro,host];
      if(!fields.every((v,i)=>typeof v==='string'&&v.length<=[90,350,350][i]))throw fail(400,'Texte trop long.');
      await db.prepare('INSERT OR REPLACE INTO homepage VALUES(1,?,?,?)').run(...fields.map(v=>v.trim()));
    }else if(['suspend','resume'].includes(action)){
      if(action==='suspend'){
        await db.prepare('INSERT OR REPLACE INTO suspended SELECT id,? FROM users WHERE id=?').run(nowIso(),id);
        await db.prepare('DELETE FROM sessions WHERE user_id=?').run(id);
      }else await db.prepare('DELETE FROM suspended WHERE user_id=?').run(id);
    }else if(['active','hidden','removed'].includes(action)){
      if(action==='active'){
        const row=await db.prepare('SELECT declaration_json FROM listings WHERE id=?').get(id);
        if(!row?.declaration_json)throw fail(409,'Déclaration de l’hôte manquante.');
        const d=JSON.parse(row.declaration_json);
        if(d.category==='Meublé en France'){
          if(!validNumber(d.registration)||d.residence==='Oui'&&!d.quotas?.[currentYear()])throw fail(409,'Déclaration à actualiser.');
          if(await db.prepare("SELECT id FROM listings WHERE id<>? AND status='active' AND json_extract(declaration_json,'$.registration')=?").get(id,d.registration))throw fail(409,'Numéro déjà publié.');
        }
      }
      await db.prepare('UPDATE listings SET status=? WHERE id=?').run(action,id);
    }else if(action==='cancel'){
      const sub=await db.prepare("SELECT paypal_id FROM subscriptions WHERE id=? AND status='active'").get(id);
      if(!/^sub_[a-zA-Z0-9]+$/.test(sub?.paypal_id))throw fail(409,'Abonnement indisponible.');
      return ok(await scheduleEnd((await db.prepare('SELECT user_id FROM subscriptions WHERE id=?').get(id)).user_id,sub.paypal_id));

    }else throw fail(400,'Action inconnue.');
    return ok({message:'Modification enregistrée.'});
  }
  if(path!=='/admin/data')throw fail(404,'Page inconnue.');
  if(tab==='copy')return ok(await db.prepare('SELECT title,intro,host FROM homepage WHERE id=1').get()||{});
  if(tab==='stats'){
    const [counts,views]=await Promise.all([
      db.prepare("SELECT (SELECT count(*) FROM users) comptes,(SELECT count(*) FROM listings WHERE status='pending') attente,(SELECT count(*) FROM bookings) réservations,(SELECT count(*) FROM subscriptions WHERE status='active') abonnements").get(),
      db.prepare("SELECT day jour,path page,hits vues FROM views WHERE day>=date('now','-29 days') ORDER BY day DESC,path").all()
    ]);
    const mail=await db.prepare("SELECT count(sent) sent,count(*)-count(sent) pending,(SELECT datetime(last_seen,'unixepoch') FROM mail_worker_state WHERE id=1) last_seen FROM mail_outbox").get();
    return ok({counts,views,mail});
  }
  if(tab==='photos')return ok(JSON.parse((await db.prepare("SELECT images_json FROM listings WHERE id=?").get(id))?.images_json||'[]'));
  const sql={
    support:`SELECT u.id,u.name nom,u.email,CASE WHEN c.staff=1 THEN 'Assistance' ELSE 'Inscrit' END dernier_envoi,c.created_at date,substr(c.body,1,100) extrait FROM support_chat c JOIN users u ON u.id=c.user_id WHERE c.seq IN (SELECT MAX(seq) FROM support_chat GROUP BY user_id) ORDER BY c.seq DESC`,
    contact:'SELECT created_at réception,email,message FROM enquiries ORDER BY created_at DESC',
    users:`SELECT u.id,u.name nom,u.email,CASE WHEN u.paypal_merchant_id IS NOT NULL OR EXISTS(SELECT 1 FROM listings WHERE owner_id=u.id) OR EXISTS(SELECT 1 FROM subscriptions WHERE user_id=u.id) THEN 'Hôte' ELSE 'Voyageur' END profil, CASE WHEN s.user_id IS NULL THEN 'active' ELSE 'suspended' END status,u.created_at inscription FROM users u LEFT JOIN suspended s ON s.user_id=u.id ORDER BY u.created_at DESC`,
    listings:`SELECT l.id,l.title logement,l.place lieu,u.email propriétaire,l.price_cents tarif,l.status,l.description,json_extract(l.declaration_json,'$.hostType') loueur,json_extract(l.declaration_json,'$.professional') entreprise,json_extract(l.declaration_json,'$.category') catégorie,json_extract(l.declaration_json,'$.registration') numéro,json_extract(l.declaration_json,'$.residence') principale,json_extract(l.declaration_json,'$.quotas') plafonds,json_extract(l.declaration_json,'$.capacity') capacité,json_extract(l.declaration_json,'$.declaredAt') déclaration,json_array_length(l.images_json) photos FROM listings l JOIN users u ON u.id=l.owner_id ORDER BY (l.status='pending') DESC,l.created_at DESC`,
    bookings:`SELECT b.id,l.title logement,g.email voyageur,h.email propriétaire,b.starts_on arrivée,b.ends_on départ,b.guests personnes,b.total_cents montant,b.status FROM bookings b JOIN listings l ON b.listing_id=l.id JOIN users g ON g.id=b.guest_id JOIN users h ON h.id=b.owner_id ORDER BY b.created_at DESC`,
    stripe:`SELECT s.id,u.email,s.paypal_id référence,s.status,s.updated_at actualisation FROM subscriptions s JOIN users u ON u.id=s.user_id WHERE s.paypal_id LIKE 'sub_%' ORDER BY s.updated_at DESC`,
    paypal:`SELECT b.id,l.title logement,h.email propriétaire,b.paypal_order_id commande,b.capture_id capture,b.total_cents montant,b.refund_cents remboursé,b.refund_id remboursement,b.status FROM bookings b JOIN listings l ON b.listing_id=l.id JOIN users h ON h.id=b.owner_id WHERE b.paypal_order_id IS NOT NULL ORDER BY b.created_at DESC`
  };
  if(!Object.hasOwn(sql,tab)||!Number.isSafeInteger(page)||page<0||page>100000)throw fail(400,'Vue inconnue.');
  const rows=await db.prepare(sql[tab]+' LIMIT 51 OFFSET ?').all(page*50);
  return ok({rows:rows.slice(0,50),more:rows.length>50});
}

const adminHtml=`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Administration · Échappée belle</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f3f7f5;color:#163c46;font:15px/1.5 system-ui}header{background:#113e43;color:white;padding:22px 5%;display:flex;align-items:center;justify-content:space-between}strong{font-size:21px;letter-spacing:-.7px}main{width:90%;max-width:1340px;margin:36px auto}h1{font-size:clamp(28px,4vw,44px);line-height:1.12;letter-spacing:-.05em}h2{font-size:20px}button,input,textarea{font:inherit;padding:11px 15px;border-radius:10px;border:1px solid #d5e5e0;background:white;color:inherit}button{cursor:pointer;font-weight:600;color:#145850;font-size:14px}button:hover,button.on,button[type=submit]{background:#126e66;color:white}button:disabled{opacity:.55}input,textarea{width:100%;margin:7px 0 18px}form,.panel,article{background:white;border:1px solid #dae7e3;border-radius:18px;padding:clamp(16px,3vw,34px)}form{max-width:680px}#login{margin:10vh auto;max-width:465px}nav,.bar{display:flex;flex-wrap:wrap;gap:7px}nav{border-bottom:1px solid #d5e5e0;padding-bottom:20px}.panel{padding:0;overflow:auto;margin:18px 0}table{width:100%;border-collapse:collapse;text-align:left}td,th{padding:14px;border-bottom:1px solid #e6eeea;min-width:100px;max-width:350px;overflow-wrap:anywhere}th,small{font-size:12px;letter-spacing:.07em;text-transform:uppercase}th{background:#e2eee9}td button{margin:3px;padding:7px}p{color:#48676b}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:12px}article b{display:block;font-size:32px;color:#126e66}#msg{color:#98420b;font-weight:600}a{color:#126e66;margin-right:8px}header span{color:#aedbd2;margin-left:12px}@media(max-width:600px){header span{display:none}main{margin-top:20px}td{min-width:130px}}
</style>
<header><div><strong>↗ Échappée belle</strong><span>Administration</span></div><button hidden id="exit">Déconnexion</button></header>
<main><p id="msg" role="status"></p><form id="login"><small>Prenium Studio</small><h1>Accès privé</h1><label>Adresse e-mail<input id="email" name="email" type="email" autocomplete="username" required></label><label>Mot de passe<input type="password" id="password" name="password" autocomplete="current-password" maxlength="200" required></label><button type="submit">Se connecter →</button><p>La session se termine après 30 minutes ou au rechargement de la page.</p><button type="button" id="backup">Utiliser la clé de secours</button></form>
<form id="recover" hidden><h1>Accès de secours</h1><label>Clé d’administration<input type="password" id="secret" autocomplete="off" required></label><button type="submit">Continuer</button> <button type="button" id="back">Retour</button></form>
<form id="setup" hidden><small>Prenium Studio</small><h1>Configurer mon accès</h1><p>Ces identifiants remplaceront les précédents et fermeront les autres sessions administrateur.</p>
<label>Adresse e-mail de connexion<input id="account" type="email" autocomplete="username" required maxlength="254"></label>
<label>Nouveau mot de passe<input type="password" autocomplete="new-password" id="first" minlength="15" maxlength="200" required></label>
<label>Confirmer le mot de passe<input type="password" autocomplete="new-password" id="second" minlength="15" maxlength="200" required></label>
<p>Utilisez au moins 15 caractères et un mot de passe unique.</p><button type="submit">Enregistrer et ouvrir le tableau de bord</button> <button type="button" id="skip">Continuer sans modifier</button></form>
<section id="desk" hidden><nav></nav><h1 id="heading"></h1><div id="view"></div></section></main>
<script nonce="NONCE_TOKEN">
const $=s=>document.querySelector(s), view=$('#view'), msg=$('#msg'),tabs={stats:'Vue d’ensemble',support:'Messagerie',users:'Comptes',listings:'Annonces',bookings:'Réservations',stripe:'Stripe',paypal:'PayPal',contact:'Contact',copy:'Contenus'};
let token='',tab='stats',page=0,serial=0,timer;
function el(tag,parent,text){const n=document.createElement(tag);if(text!=null)n.textContent=text;parent.append(n);return n}
function button(p,t,fn){const b=el('button',p,t);b.onclick=fn;return b}
function reset(){for(const f of document.forms)f.reset();$('#recover').hidden=$('#setup').hidden=true;clearTimeout(timer);token='';serial++;view.replaceChildren();$('#desk').hidden=$('#exit').hidden=true;$('#login').hidden=false;msg.textContent=''}
async function api(path,data={}){
 const r=await fetch('/admin/'+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(data)});
 const j=await r.json();if(!r.ok){if(r.status===401)reset();throw Error(j.error)}return j
}
function error(e){msg.textContent=e.message}
function enter(result){
 clearTimeout(timer);token=result.token;timer=setTimeout(reset,1800000);
 for(const f of document.forms){f.reset();f.hidden=true}
 msg.textContent='';$('#exit').hidden=false;
 if(result.recovery){$('#setup').hidden=false;return}
 $('#desk').hidden=false;load('stats')
}
$('#backup').onclick=()=>{reset();$('#login').hidden=true;$('#recover').hidden=false};
$('#back').onclick=reset;
$('#skip').onclick=()=>{$('#setup').reset();$('#setup').hidden=true;$('#desk').hidden=false;load('stats')};
for(const id of ['login','recover','setup']){
 $('#'+id).onsubmit=async e=>{
  e.preventDefault();const submit=e.currentTarget.querySelector('button[type=submit]');
  if(id==='setup'&&$('#first').value!==$('#second').value){msg.textContent='Les mots de passe ne correspondent pas.';return}
  const data=id==='setup'?{email:$('#account').value,password:$('#first').value}:id==='recover'?{key:$('#secret').value}:{email:$('#email').value,password:$('#password').value};
  submit.disabled=true;
  try{enter(await api(id==='setup'?'password':'login',data))}catch(e){error(e)}finally{submit.disabled=false}
 }
}
$('#exit').onclick=()=>{api('logout').catch(()=>{});reset()};
const labels={active:'Actif',hidden:'Masquée',removed:'Retirée',pending:'En attente',suspended:'Suspendu',confirmed:'Confirmée',expired:'Expirée',cancelled:'Annulée',canceled:'Résilié',past_due:'Impayé',refunded:'Remboursé',paid:'Payée'};
async function save(data,question){
 if(question&&!confirm(question))return;
 try{const res=await api('save',data);await load(tab,page);msg.textContent=res.message}catch(e){error(e)}
}
async function chatWith(id,label,before=0){
 const seq=++serial;
 view.replaceChildren();msg.textContent='';$('#heading').textContent='Assistance · '+label;
 button(view,'← Conversations',()=>load('support'));
 try{
 const d=await api('support',{id,before});
 if(seq!==serial)return;
 if(d.older)button(view,'Messages précédents',()=>chatWith(id,label,d.items[0].seq));
 button(view,'Actualiser les derniers messages',()=>chatWith(id,label));
 const list=el('div',view);list.style.cssText='max-height:45vh;overflow:auto;margin:16px 0';
 if(!d.items.length)el('p',list,'Aucun message. Vous pouvez écrire à cet inscrit.');
 for(const m of d.items){
 const card=el('article',list);card.style.cssText='margin:6px 0;white-space:pre-wrap;overflow-wrap:anywhere;background:'+(m.staff?'#def1ea':'white');
 el('strong',card,(m.staff?'Assistance':d.name)+' · '+new Date(m.created_at).toLocaleString('fr-FR'));el('div',card,m.body)}
 list.scrollTop=list.scrollHeight;
 if(before)return;
 const input=el('textarea',view);input.rows=4;input.maxLength=4000;input.placeholder='Votre réponse à '+label;
 const send=button(view,'Envoyer en tant qu’assistance',async()=>{
 if(!input.value.trim())return;
 send.disabled=true;input.readOnly=true;
 try{await api('support',{id,message:input.value});if(seq===serial)await chatWith(id,label)}
 catch(e){if(seq===serial){msg.textContent=e.message;input.readOnly=false;send.disabled=false}}
 });
 }catch(e){if(seq===serial)msg.textContent=e.message}
}
function table(rows,actions=false){
 if(!rows.length){el('p',view,'Aucun élément à afficher.');return}
 const box=el('div',view);box.className='panel';const t=el('table',box),tr=el('tr',t);
 const keys=Object.keys(rows[0]).filter(k=>k!=='id'||['paypal','bookings'].includes(tab));
 for(const k of keys)el('th',tr,k==='images_json'?'Photos':k==='status'?'État':k);
 if(actions)el('th',tr,'Actions');
 for(const r of rows){
 const row=el('tr',t);
 for(const k of keys){
 const cell=el('td',row),v=r[k];
 if(k==='photos'){if(v)button(cell,'Voir ('+v+')',async()=>{try{const photos=await api('data',{tab:'photos',id:r.id});cell.replaceChildren();for(const url of photos)if(/^(https:\\/\\/|data:image\\/)/i.test(url)){const image=el('img',cell);image.width=200;image.alt=r.logement;image.src=url}}catch(e){error(e)}});continue}
 cell.textContent=['montant','remboursé','tarif'].includes(k)?(v/100).toLocaleString('fr-FR',{style:'currency',currency:'EUR'}):k==='status'?labels[v]||v:v??'—'
 }
 if(!actions)continue;
 const td=el('td',row),act=(a,label,q)=>button(td,label,()=>save({action:a,id:r.id},q+' — '+(r.logement||r.email)+' ?'));
 if(tab==='support'||(tab==='users'&&r.status==='active'))button(td,'Écrire',()=>chatWith(r.id,r.nom+' · '+r.email));
 if(tab==='users')r.status==='active'?act('suspend','Suspendre','Bloquer les connexions et masquer les annonces sans interrompre la facturation'):act('resume','Réactiver','Rétablir l’accès');
 if(tab==='listings'){if(r.status!=='active')act('active',r.status==='removed'?'Restaurer':'Valider','Je confirme avoir contrôlé les justificatifs, la commune, le numéro et les plafonds applicables. Publier');if(r.status==='active')act('hidden','Masquer','Masquer cette annonce');if(r.status!=='removed')act('removed','Retirer','Retirer cette annonce en conservant les réservations')}
 if(tab==='stripe'){if(/^sub_[a-zA-Z0-9]+$/.test(r.référence)){const a=el('a',td,'Ouvrir Stripe');a.href='https://dashboard.stripe.com/subscriptions/'+r.référence;a.target='_blank';a.rel='noopener noreferrer'}if(r.status==='active')act('cancel','Résilier','Demander à Stripe de résilier '+r.référence+' en fin de période payée')}
 }
}
async function load(next,p=0){
 const seq=++serial;tab=next;page=p;msg.textContent='';$('nav').replaceChildren();
 for(const [k,v] of Object.entries(tabs))button($('nav'),v,()=>load(k)).className=k===tab?'on':'';
 $('#heading').textContent=tabs[tab];view.textContent='Chargement…';
 try{const d=await api('data',{tab,page});if(seq!==serial)return;view.replaceChildren();
 if(tab==='stats'){
 const cards=el('div',view);cards.className='cards';for(const [k,v] of Object.entries({...d.counts,'pages vues':d.views.reduce((n,r)=>n+r.vues,0)})){const c=el('article',cards);el('small',c,k==='attente'?'À valider':k);el('b',c,v)}
 el('h2',view,'Confirmations par e-mail · 30 jours');el('p',view,d.mail.sent+' envois acceptés par Google · '+d.mail.pending+' sans confirmation d’envoi. Dernier contrôle du service : '+(d.mail.last_seen?d.mail.last_seen+' UTC':'en attente de connexion'));
 el('h2',view,'Fréquentation sur 30 jours');el('p',view,'Pages publiques demandées depuis la mise en service du compteur, robots inclus. Jours en UTC.');table(d.views);return}
 if(tab==='copy'){
 const f=el('form',view);el('p',f,'Accueil en français · Effacez un champ pour retrouver le texte initial.');
 for(const [k,label] of Object.entries({title:'Titre principal',intro:'Présentation',host:'Invitation aux propriétaires'})){const a=el('textarea',el('label',f,label));a.name=k;a.maxLength=k==='title'?90:350;a.rows=3;a.value=d[k]||''}
 el('button',f,'Publier sur le site').type='submit';f.onsubmit=e=>{e.preventDefault();save({action:'copy',...Object.fromEntries(new FormData(f))},'Publier ces textes sur la page d’accueil ?')};return}
 el('p',view,({contact:'Demandes reçues. Répondez à l’adresse indiquée depuis votre messagerie professionnelle.',support:'Pour démarrer une conversation, choisissez Écrire dans Comptes. Les échanges privés ne sont pas inclus.',users:'La suspension ne résilie pas un abonnement.',listings:'Une annonce validée nécessite un abonnement actif pour être visible.',stripe:'Abonnements synchronisés avec Stripe. Une résiliation en fin de période laisse l’accès actif jusqu’à échéance.',paypal:'Commandes, encaissements et remboursements enregistrés pour les réservations.',bookings:'Historique des séjours et état des réservations.'})[tab]);
 table(d.rows,['support','users','listings','stripe'].includes(tab));const bar=el('div',view);bar.className='bar';if(page)button(bar,'← Précédent',()=>load(tab,page-1));button(bar,'Actualiser',()=>load(tab,page));if(d.more)button(bar,'Suivant →',()=>load(tab,page+1))
 }catch(e){if(seq===serial){view.replaceChildren();error(e)}}
}
window.addEventListener('pagehide',reset)
</script></html>`;
// Le navigateur produit des JPEG via canvas. Ne conserver que les segments
// nécessaires à l'affichage, sans métadonnées ni contenu après la fin d'image.
let photoIndex, photoRefresh, nextRefresh=0;
const indexFresh=()=>photoIndex && Date.now()-photoIndex.readUInt32BE(4)*1000 < 72*3600000;
async function refreshPhotos(){
  if(photoRefresh)return photoRefresh;
  if(Date.now()<nextRefresh)return;
  photoRefresh=(async()=>{
    nextRefresh=Date.now()+60000;
    try{
      const response=await fetch('https://github.com/ThomasWillemain/Echapp-e-belle/releases/download/photo-index-v1/photo-index.bin',{signal:AbortSignal.timeout(30000)});
      const size=Number(response.headers.get('content-length'));
      if(!response.ok||!Number.isInteger(size)||size<160044||size>128000044)throw Error();
      const buf=Buffer.alloc(size);
      let offset=0;
      for await(const part of response.body){buf.set(part,offset);offset+=part.length;}
      const age=Date.now()-buf.readUInt32BE(4)*1000;
      if(offset!==size||buf.toString('ascii',0,4)!=='EB01'||size!==44+16*buf.readUInt32BE(8)||
          age < -300000 || age>=72*3600000 ||
          !createHash('sha256').update(buf.subarray(0,-32)).digest().equals(buf.subarray(-32)))throw Error();
      photoIndex=buf;
      nextRefresh=Date.now()+Math.min(6*3600000,Math.max(60000,72*3600000-age));
      console.log('Photo signatures ready',buf.readUInt32BE(8));
    }catch{console.error('Photo signature refresh failed');}
  })();
  try{await photoRefresh;}finally{photoRefresh=null;}
}
if(process.env.RENDER==='true')void refreshPhotos();
function knownPhotoThreat(bytes){
  for(const alg of ['sha256','sha1','md5']){
    const hex=createHash(alg).update(bytes).digest('hex');
    const key=createHash('sha256').update('photo1:'+hex).digest().subarray(0,16);
    let lo=0, hi=photoIndex.readUInt32BE(8);
    while(lo<hi){
      const mid=(lo+hi)>>>1, pos=12+mid*16;
      const cmp=key.compare(photoIndex,pos,pos+16);
      if(!cmp)return true;
      if(cmp<0)hi=mid;else lo=mid+1;
    }
  }
  return false;
}
function suspiciousPhoto(bytes){
  if(bytes.includes('EICAR-STANDARD-ANTIVIRUS-TEST-FILE')||
     /<\?php\s|<script[\s>]/i.test(bytes.toString('latin1')))return true;
  for(let i=bytes.indexOf('MZ');i>=0&&i+64<=bytes.length;i=bytes.indexOf('MZ',i+2)){
    const p=i+bytes.readUInt32LE(i+60);
    if(p>=i+64&&p+4<=bytes.length&&bytes.readUInt32LE(p)===0x4550)return true;
  }
  return false;
}
async function inspectPhoto(bytes){
  if(!suspiciousPhoto(bytes)){
    if(!indexFresh())await refreshPhotos();else void refreshPhotos();
    if(!indexFresh())throw fail(503,'Analyse antivirus indisponible. Réessayez dans quelques minutes.');
    if(!knownPhotoThreat(bytes))return;
  }
  try{
    await db.prepare("INSERT OR IGNORE INTO mail_outbox(user_id,kind,ref) VALUES('system:photo','photo_threat',?)").run(String(Math.floor(Date.now()/900000)));
  }catch{console.error('Photo blocked, security notification failed');}
  throw fail(400,'Photo bloquée par le contrôle de sécurité.');
}
async function checkedPhoto(value){
  if(typeof value==='string' && value.length<=3000000 && /^data:[^,]{0,100};base64,/.test(value)){
    await inspectPhoto(Buffer.from(value.slice(value.indexOf(',')+1),'base64'));
  }
  const clean=cleanListingPhoto(value);
  if(clean!==value)await inspectPhoto(Buffer.from(clean.split(',')[1],'base64'));
  return clean;
}
function cleanListingPhoto(value) {
  const invalid = () => { throw fail(400, 'Photo non valide. Choisissez une autre image.'); };
  const prefix = 'data:image/jpeg;base64,';
  if (typeof value !== 'string' || value.length > 3000000 || !value.startsWith(prefix)) invalid();
  const encoded = value.slice(prefix.length);
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.length < 20 || bytes.toString('base64') !== encoded || bytes.readUInt16BE(0) !== 0xffd8) invalid();
  const out = [bytes.subarray(0,2)];
  let p=2, frame=false, quant=false, huffman=false, scans=0, segments=0;
  while (p+1 < bytes.length && ++segments <= 512) {
    const start=p;
    if (bytes[p++] !== 255) invalid();
    const marker=bytes[p++];
    if (marker === 0xd9) {
      if (!scans || p !== bytes.length) invalid();
      out.push(bytes.subarray(start,p));
      return prefix + Buffer.concat(out).toString('base64');
    }
    if (p+2 > bytes.length) invalid();
    const length=bytes.readUInt16BE(p), end=p+length;
    if (length<2 || end>bytes.length) invalid();
    if ((marker>=0xe0 && marker<=0xef) || marker===0xfe) { p=end; continue; }
    if (marker===0xc0 || marker===0xc2 || marker===0xc1) {
      if (frame || length<11 || bytes[p+2]!==8) invalid();
      const height=bytes.readUInt16BE(p+3), width=bytes.readUInt16BE(p+5), channels=bytes[p+7];
      if (!width || !height || width>8192 || height>8192 || width*height>12000000 ||
          ![1,3].includes(channels) || length!==8+3*channels) invalid();
      frame=true;
    } else if (marker===0xdb && length>=67) quant=true;
    else if (marker===0xc4 && length>=20) huffman=true;
    else if (marker===0xda) {
      if (!frame || !quant || !huffman || length<8 || length!==6+2*bytes[p+2]) invalid();
      scans++;
    } else if (marker!==0xdd || length!==4) invalid();
    out.push(bytes.subarray(start,end));
    p=end;
    if (marker===0xda) {
      while (p+1<bytes.length) {
        if (bytes[p]!==255) { p++; continue; }
        if (bytes[p+1]===0 || (bytes[p+1]>=208 && bytes[p+1]<=215)) { p+=2; continue; }
        break;
      }
      if (p===end) invalid();
      out.push(bytes.subarray(end,p));
    }
  }
  invalid();
}

// Plafond temporaire par identifiant, sans stocker l'adresse en clair.
const loginWindows = new Map();
function limitLogin(email) {
  const key=hash('login:'+email), now=Date.now();
  let bucket=loginWindows.get(key);
  if (!bucket || bucket.until<=now) {
    if (loginWindows.size>=5000) loginWindows.delete(loginWindows.keys().next().value);
    bucket={until:now+60000,count:0};
    loginWindows.set(key,bucket);
  }
  if (++bucket.count>10) throw fail(429,'Trop de tentatives. Réessayez dans une minute.');
  return key;
}

async function route(req, res) {
  const url = new URL(req.url, BASE_URL);
  const path = url.pathname;
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Content-Type-Options','nosniff');

  if(path.startsWith('/api/')||path==='/contact'||path==='/retractation'||path==='/confidentialite')res.setHeader('Cache-Control','no-store');
  if(/^\/illustrations\/[0-5]\.jpg$/.test(path)){
    const index=Number(path.split('/').pop()[0]);
    let photo=artCache.get(index);
    if(!photo){
      photo=fetch(artSources[index],{redirect:'error',headers:{Accept:'image/jpeg'},signal:AbortSignal.timeout(12000)}).then(async r=>{
        if(!r.ok||!/^image\/(?:jpeg|webp|avif)/.test(r.headers.get('content-type')||''))throw Error('Illustration indisponible');
        return {type:r.headers.get('content-type'),bytes:Buffer.from(await r.arrayBuffer())};
      });
      artCache.set(index,photo);
    }
    try{
      const data=await photo;
      res.writeHead(200,{'Content-Type':data.type,'Cache-Control':'public, max-age=604800','X-Content-Type-Options':'nosniff'});
      return res.end(data.bytes);
    }catch{artCache.delete(index);res.writeHead(503,{'Cache-Control':'no-store'});return res.end();}
  }
  if(path==='/api/mail-worker')return mailWorker(req,res);
  if(path==='/admin'||path.startsWith('/admin/'))return adminRoute(req,res,path);
  if(req.method==='GET'&&adminPages.includes(path)){
    db.prepare("INSERT INTO views VALUES(date('now'),?,1) ON CONFLICT(day,path) DO UPDATE SET hits=hits+1").run(path).catch?.(()=>{});
  }
  const origin='https://echappee-belle.onrender.com';
  if(path==='/contact'&&req.method==='POST'){
    if(req.headers.origin!==new URL(BASE_URL).origin||!req.headers['content-type']?.startsWith('application/x-www-form-urlencoded'))throw fail(403,'Formulaire requis.');
    const form=new URLSearchParams(await rawBody(req));
    const email=(form.get('email')||'').trim().toLowerCase(),withdraw=form.get('purpose')==='withdraw';
    const name=(form.get('name')||'').trim(),reference=(form.get('reference')||'').trim();
    if(withdraw&&(!name||!reference||name.length>100||reference.length>150))throw fail(400,'Nom et référence requis.');
    const message=withdraw?'Rétractation de l’abonnement hôte — '+name+' — '+reference:(form.get('message')||'').trim();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||message.length<8||message.length>2500)throw fail(400,'Vérifiez votre adresse et la longueur du message.');
    const receipt=randomBytes(15).toString('hex'),sent=nowIso();
    const inserted=await db.prepare("INSERT INTO enquiries SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM enquiries WHERE email=? AND created_at>?)<5").run(receipt,email,message,sent,email,new Date(Date.now()-3600000).toISOString());
    if(!inserted.changes)throw fail(429,'Limite de demandes atteinte. Réessayez dans une heure.');
    if(withdraw){
      res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8','Content-Disposition':'attachment; filename="retractation.txt"','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
      return res.end(['Échappée belle • Accusé de réception',sent,receipt,email,message,'Votre demande est enregistrée pour traitement par Prenium Studio.'].join('\n'));
    }
    res.writeHead(303,{Location:'/contact/merci'});return res.end();
  }
  if((Object.hasOwn(legalPages,path)||path==='/contact/merci')&&['GET','HEAD'].includes(req.method)){
    const page=legalPages[path]||{title:'Demande enregistrée',intro:'Votre message est disponible dans l’espace de gestion de Prenium Studio.',sections:[],target:'accueil',action:'Retour à l’accueil'};
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'",'X-Robots-Tag':'noindex, follow'});
    return res.end(await legalLanguage(guidePage(page,origin+path),url.searchParams.get('lang')));
  }
  if(path.endsWith('/')&&Object.hasOwn(guides,path.slice(0,-1))){res.writeHead(301,{Location:path.slice(0,-1)});return res.end()}
  if(Object.hasOwn(guides,path) && ['GET','HEAD'].includes(req.method)){
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
    return res.end(guidePage(guides[path],origin+path));
  }
  if(path==='/robots.txt'||path==='/sitemap.xml'){
    const robots=path==='/robots.txt';
    res.writeHead(200,{'Content-Type':robots?'text/plain; charset=utf-8':'application/xml; charset=utf-8'});
    return res.end(robots?'User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: '+origin+'/sitemap.xml\n':'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+['/',...Object.keys(guides)].map(p=>'<url><loc>'+origin+p+'</loc></url>').join('')+'</urlset>');
  }
  if(path==='/index.html'){res.writeHead(301,{Location:'/'});return res.end()}
  if(path==='/' && ['GET','HEAD'].includes(req.method)){
    let html=await readFile(resolve(PUBLIC_DIR,'index.html'),'utf8');
    html=html.replace('<div class="footer-links">','<div class="footer-links" style="flex-wrap:wrap">'+guideLinks);
    const [copy,latest]=await Promise.all([db.prepare('SELECT * FROM homepage WHERE id=1').get(),db.prepare(`SELECT l.title,l.place,l.price_cents ${publicListings} LIMIT 12`).all()]);
    const preview=latest.length?latest.map(row=>`<article class="stay" style="padding:18px"><h3>${escapeCopy(row.title)}</h3><p>${escapeCopy(row.place)} · ${money(row.price_cents)} € / nuit</p></article>`).join(''):'<div class="empty">Aucune annonce publiée pour le moment. <a href="/sejours">Préparer mon séjour</a> ou <a href="/devenir-hote">proposer mon logement</a>.</div>';
    html=html.replace('id="stayGrid"></div>',()=> 'id="stayGrid">'+preview+'</div>');
    if(copy?.title)html=html.replace(/<h1 class="serif">.*?<\/h1>/,()=>'<h1 class="serif">'+escapeCopy(copy.title)+'</h1>');
    if(copy?.intro)html=html.replace(/<\/h1><p>.*?<\/p>/,()=>'</h1><p>'+escapeCopy(copy.intro)+'</p>');
    if(copy?.host)html=html.replace(/(<section class="host-banner".*?<p>).*?<\/p>/,(_,start)=>start+escapeCopy(copy.host)+'</p>');
    const google=process.env.GOOGLE_SITE_VERIFICATION;
    html=html.replace('</head>','<meta name="msvalidate.01" content="A61A075764591472D9AD210E96FFFB20" /></head>');
    if(google&&/^[\w-]+$/.test(google))html=html.replace('</head>','<meta name="google-site-verification" content="'+google+'"></head>');
    if(!remote)html=html.replace('<body>','<body><aside style="background:#143f40;color:white;text-align:center;padding:9px;font:14px system-ui">Démo gratuite · Données temporaires · Paiements désactivés · Utilisez des données fictives</aside>');
    else if(!stripeReady())html=html.replace('<body>','<body><aside style="text-align:center;padding:8px">Abonnements en cours de configuration · Paiements indisponibles</aside>');
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; object-src 'none'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",'X-Content-Type-Options':'nosniff'});
    return res.end(html);
  }
  if(!remote && req.method==='POST' && /^\/api\/(subscriptions|bookings|stripe|paypal)(\/|$)/.test(path))throw fail(403,'Paiements désactivés en démonstration.');

 if(req.method==='POST'&&path==='/api/card/host'){
    const s=await requireSession(req),data=await body(req);
    if(!connectReady||data.consent!==true||await subscriptionStatus(s.id)!=='active')throw fail(403,'Compte Stripe Connect et abonnement actif nécessaires.');
    let acct=(await db.prepare('SELECT card_host FROM users WHERE id=?').get(s.id)).card_host;
    if(!acct){
      const a=await createMerchant(s.id,data.country);
      if(!/^acct_[a-zA-Z0-9]+$/.test(a.id))throw fail(503,'Compte Stripe indisponible.');
      await db.prepare('UPDATE users SET card_host=? WHERE id=? AND card_host IS NULL').run(a.id,s.id);
      acct=(await db.prepare('SELECT card_host FROM users WHERE id=?').get(s.id)).card_host;
    }
    const ready=await hostReady(acct);
    await db.prepare('UPDATE users SET card_enabled=? WHERE id=?').run(ready?'yes':null,s.id);
    if(ready)return json(res,200,{ready});
    const link=await connectApi('account_links',{account:acct,type:'account_onboarding',refresh_url:BASE_URL+'/?card=host',return_url:BASE_URL+'/?card=host'});
    if(!link.url?.startsWith('https://connect.stripe.com/'))throw fail(503,'Lien Stripe indisponible.');
    return json(res,200,{url:link.url});
  }
  if(req.method==='POST'&&path==='/api/listings/deposit'){
    const user=await requireSession(req),data=await body(req);
    const pct=data.pct;
    if(!Number.isInteger(pct)||(pct!==0&&(pct<10||pct>50)))throw fail(400,'Choisissez de 10 à 50 % ou désactivez l’acompte.');
    if(pct){
      const host=await db.prepare('SELECT card_host FROM users WHERE id=?').get(user.id);
      if(!connectReady||!await hostReady(host.card_host))throw fail(409,'Activez Stripe Connect avant de proposer un acompte.');
    }
    const result=await db.prepare("UPDATE listings SET deposit_pct=? WHERE id=? AND owner_id=? AND status!='removed'").run(String(pct),String(data.id),user.id);
    if(!result.changes)throw fail(404,'Annonce introuvable.');
    return json(res,200,{pct});
  }
  if(req.method==='POST'&&path==='/api/card/stay'){
    const s=await requireSession(req),data=await body(req);
    const b=await db.prepare("SELECT b.*,u.card_host,u.card_enabled FROM bookings b JOIN users u ON u.id=b.owner_id WHERE b.id=? AND b.guest_id=? AND b.status='confirmed' AND b.capture_id IS NULL AND b.paypal_order_id IS NULL").get(String(data.id),s.id);
    const step=data.step??'full';
    if(!b||data.cents!==payable(b,step)||(b.pay_lock&&step!==(b.card_step||'full')))throw fail(409,'Vérifiez la réservation et son montant.');
    if(!b.pay_lock){
      if(data.stop||!connectReady||b.card_enabled!=='yes'||b.starts_on<=nowIso().slice(0,10)||!(await hostReady(b.card_host)))throw fail(409,'Paiement par carte indisponible.');
      const now=Math.floor(Date.now()/1000),cutoff=Date.parse(b.starts_on+'T00:00:00Z')/1000;
      if(step==='deposit'&&cutoff-now<86400)throw fail(409,'Moins de 24 h avant le jour d’arrivée. Choisissez le paiement intégral.');
      if(b.deposit_id&&b.card_account!==b.card_host)throw fail(409,'Le compte de l’hôte a changé. Contactez le support.');
      if(step==='balance'&&cutoff-now<=1920)throw fail(409,'Délai de paiement par carte dépassé. Contactez l’hôte pour le solde.');
      b.card_step=step;
      b.pay_lock='card:'+randomBytes(16).toString('hex')+':'+(step==='balance'?Math.min(now+3600,cutoff):now+3600);
      b.card_account=b.card_host;
      const lock=await db.prepare("UPDATE bookings SET pay_lock=?,card_account=?,card_step=? WHERE id=? AND deposit_id IS ? AND pay_lock IS NULL AND paypal_order_id IS NULL AND capture_id IS NULL AND status='confirmed' AND owner_id NOT IN (SELECT user_id FROM suspended)").run(b.pay_lock,b.card_account,step,b.id,b.deposit_id);
      if(!lock.changes)throw fail(409,'Actualisez la réservation.');
    }
    if(!b.pay_lock.startsWith('card:'))throw fail(409,'Autre paiement en cours.');
    const url=await cardSession(b,data.stop===true);
    return json(res,200,{url:data.stop?null:url});
  }
  if(req.method==='POST' && path==='/api/stripe/webhook')return stripeHook(req,res);
  if (req.method === 'GET' && path === '/api/health') {
    return json(res, 200, { ok: true, cardConnect:connectReady, photoScanner:indexFresh()?'ready':'unavailable', paymentsConfigured: onlineReady(), mode: PAYPAL_MODE,
      stayPayment:onlineReady()?'direct-or-paypal':'direct-at-arrival',marketplaceApproved:process.env.PAYPAL_MARKETPLACE_APPROVED==='true',subscriptionPlanConfigured:stripeReady(),monthlyPlanVerified });
  }
  if (req.method === 'GET' && path === '/api/me') {
    const s = await currentSession(req);
    const user=s?(await db.prepare('SELECT paypal_merchant_id FROM users WHERE id=?').get(s.id)):null;
    return json(res, 200, { user: s ? publicUser(s) : null, csrf: s?.csrf || null, subscription: s ? await subscriptionStatus(s.id) : 'inactive', paypalSellerConnected:Boolean(user?.paypal_merchant_id) });
  }
  if (req.method === 'POST' && path === '/api/auth/register') {
    const data = await body(req);
    if(data.terms!==termsVersion)throw fail(400,'Veuillez actualiser la page et accepter les CGU en vigueur.');
    const name = String(data.name || '').trim().slice(0, 80);
    const email = String(data.email || '').trim().toLowerCase();
    const password = String(data.password || '');
    if (email.length>254||/[,;<>]/.test(email)||name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || password.length > 200) {
      throw fail(400, 'Indiquez un prénom, une adresse e-mail valide et un code d’au moins 12 caractères.');
    }
    const id = randomBytes(16).toString('hex');
    const salt = randomBytes(16).toString('hex');
    const passwordHash = (await scrypt(password, salt, 64)).toString('hex');
    try { (await db.prepare('INSERT INTO users(id,email,name,salt,password_hash,created_at,terms_version) VALUES(?,?,?,?,?,?,?)').run(id,email,name,salt,passwordHash,nowIso(),termsVersion)); }
    catch { throw fail(409, 'Un compte existe déjà pour cette adresse.'); }
    return await createSession(res, id, { id, email, name });
  }
  if (req.method === 'POST' && path === '/api/auth/login') {
    const data = await body(req);
    const email = String(data.email || '').trim().toLowerCase();
    const password = String(data.password || '');
    const loginKey=limitLogin(email);
    const user = (await db.prepare('SELECT * FROM users WHERE email=?').get(email));
    const candidate = await scrypt(password, user?.salt || 'invalid-user-salt', 64);
    const expected = user ? Buffer.from(user.password_hash, 'hex') : Buffer.alloc(64);
    if (!user || !timingSafeEqual(candidate, expected)) throw fail(401, 'Adresse e-mail ou code incorrect.');
    loginWindows.delete(loginKey);
    return await createSession(res, user.id, publicUser(user));
  }
  if(req.method==='POST'&&path==='/api/privacy'){
    const actor=await requireSession(req),data=await body(req);
    const user=await db.prepare('SELECT * FROM users WHERE id=?').get(actor.id);
    const digest=await scrypt(String(data.password||''),user.salt,64);
    if(!timingSafeEqual(digest,Buffer.from(user.password_hash,'hex')))throw fail(403,'Mot de passe incorrect.');
    if(data.action==='export'){
      const all=sql=>db.prepare(sql).all(actor.id);
      const listings=await all('SELECT title,place,type,price_cents,description,images_json,status,created_at,declaration_json FROM listings WHERE owner_id=?');
      for(const row of listings){row.photos=JSON.parse(row.images_json);row.declaration=JSON.parse(row.declaration_json||'{}');delete row.images_json;delete row.declaration_json}
      return json(res,200,{date:nowIso(),compte:{nom:user.name,email:user.email,creation:user.created_at,conditions:user.terms_version},annonces:listings,
        sejours:await db.prepare("SELECT id,starts_on,ends_on,guests,total_cents,status,created_at,cancelled_at,refund_cents FROM bookings WHERE guest_id=? OR owner_id=?").all(actor.id,actor.id),
        assistance:await all('SELECT staff,body,created_at FROM support_chat WHERE user_id=? ORDER BY seq'),
        messagesEnvoyes:await all('SELECT body,created_at FROM messages WHERE sender_id=?'),
        avis:await all('SELECT rating,body,created_at FROM reviews WHERE author_id=?'),
        confirmations:await all("SELECT kind AS evenement,datetime(created,'unixepoch') AS creation_utc,datetime(sent,'unixepoch') AS envoi_utc FROM mail_outbox WHERE user_id=? ORDER BY created DESC"),
        abonnements:await all('SELECT status,updated_at FROM subscriptions WHERE user_id=?')});
    }
    if(!['Accès','Rectification','Effacement','Limitation','Opposition','Portabilité'].includes(data.action))throw fail(400,'Choisissez un droit.');
    const ref=randomBytes(10).toString('hex'),date=nowIso();
    const message='RGPD · '+data.action+' · '+ref+' · '+String(data.detail||'').trim().slice(0,1800);
    const inserted=await db.prepare("INSERT INTO enquiries SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM enquiries WHERE email=? AND created_at>?)<5").run(ref,user.email,message,date,user.email,new Date(Date.now()-3600000).toISOString());
    if(!inserted.changes)throw fail(429,'Limite horaire atteinte. Utilisez les coordonnées de l’éditeur.');
    return json(res,201,{ref,date});
  }
  if (req.method === 'POST' && path === '/api/auth/logout') {
    const session = await requireSession(req);
    (await db.prepare('DELETE FROM sessions WHERE token_hash=?').run(session.token_hash));
    return json(res, 200, { ok: true }, { 'Set-Cookie': cookie('', 0) });
  }
  if(req.method==='POST'&&path==='/api/translate'){
    const {kind,ids,language}=await body(req)||{};
    const target=language==='zh-Hans'?'zh':language;
    if(!['listing','message'].includes(kind)||!Array.isArray(ids)||!ids.length||ids.length>8||ids.some(v=>typeof v!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(v))||!['fr','en','es','it','pt','ru','ar','de','zh'].includes(target))throw fail(400,'Paramètres invalides.');
    const marks=ids.map(()=>'?').join(',');
    let rows;
    if(kind==='message'){
      const session=await requireSession(req);
      const results=await db.prepare('SELECT id, body FROM messages WHERE (guest_id=? OR owner_id=?) AND id IN ('+marks+')').all(session.id,session.id,...ids);
      rows=results.map(r=>({id:r.id,values:[r.body]}));
    }else{
      const results=await db.prepare('SELECT id,title,description FROM (SELECT l.id,l.title,l.description '+publicListings+') WHERE id IN ('+marks+')').all(...ids);
      rows=results.map(r=>({id:r.id,values:[r.title,r.description||'']}));
    }
    if(!rows.length)return json(res,200,{items:[]});
    try{
      const {translateRows}=await import('./mt.mjs');
      const items=await translateRows(rows,target,kind==='listing');
      return json(res,200,{items});
    }catch{return json(res,503,{error:'Traduction momentanément indisponible.'})}
  }
  if (req.method === 'GET' && path === '/api/listings') {
    const rows = (await db.prepare(`SELECT l.* ${publicListings}`).all());
    return json(res, 200, { listings: await Promise.all(rows.map(listingRow)) });
  }
  async function expireRequests(){
    await db.prepare("UPDATE bookings SET status='expired' WHERE status='pending' AND paypal_order_id IS NULL AND (created_at<? OR starts_on<?)").run(new Date(Date.now()-48*3600000).toISOString(),nowIso().slice(0,10));
  }
  if(req.method==='POST'&&path==='/api/bookings/confirm'){
    const session=await requireSession(req),data=await body(req);
    await expireRequests();
    if(data.agreed!==true)throw fail(400,'Confirmez votre accord écrit avec le voyageur.');
    const candidate=await db.prepare("SELECT l.*,b.starts_on,b.ends_on FROM bookings b JOIN listings l ON b.listing_id=l.id WHERE b.id=? AND b.owner_id=? AND b.status='pending'").get(String(data.id),session.id);
    if(!candidate)throw fail(409,'Demande indisponible ou expirée.');
    const limits=checkNights(candidate,candidate.starts_on,candidate.ends_on,String(data.id));
    const result=await db.prepare(`UPDATE bookings SET status='confirmed' WHERE id=? AND owner_id=? AND status='pending' AND paypal_order_id IS NULL
      AND listing_id IN (SELECT id FROM listings WHERE status='active' AND owner_id NOT IN (SELECT user_id FROM suspended))
      AND owner_id IN (SELECT user_id FROM subscriptions WHERE status='active')${limits.sql}`).run(String(data.id),session.id,...limits.args);
    if(!result.changes)throw fail(409,'Demande indisponible ou expirée.');
    return json(res,200,{ok:true});
  }
  if (req.method === 'GET' && path === '/api/dashboard') {
    await expireRequests();
    const s = await requireSession(req);
    await syncCards(s.id);
    const hostCard=await db.prepare('SELECT card_host,card_enabled FROM users WHERE id=?').get(s.id);
    if(hostCard.card_host&&connectReady){
      try{
        const enabled=await hostReady(hostCard.card_host)?'yes':null;
        if(enabled!==hostCard.card_enabled)await db.prepare('UPDATE users SET card_enabled=? WHERE id=?').run(enabled,s.id);
        hostCard.card_enabled=enabled;
      }catch{hostCard.card_enabled=null;}
    }
    const listings = await Promise.all((await db.prepare('SELECT * FROM listings WHERE owner_id=? ORDER BY created_at DESC').all(s.id)).map(async row=>({...await listingRow(row),annual:JSON.parse(row.declaration_json||'{}').residence==='Oui'})));
    const bookings = (await db.prepare(`SELECT b.id,b.listing_id,b.guest_id,b.owner_id,b.starts_on,b.ends_on,b.guests,b.total_cents,b.status,b.refund_cents,b.deposit_pct,b.card_step,(b.deposit_id IS NOT NULL) deposit_paid,(b.pay_lock='refund') refunding,(b.card_account IS NOT NULL) card,(o.card_enabled='yes' AND b.paypal_order_id IS NULL) card_ok,(b.capture_id IS NOT NULL) paid,(b.pay_lock IS NOT NULL) processing,(l.paypal_merchant_id IS NOT NULL) can_pay,l.title listing_title,l.place,g.name guest_name,
      o.name owner_name FROM bookings b JOIN listings l ON l.id=b.listing_id JOIN users g ON g.id=b.guest_id
      JOIN users o ON o.id=b.owner_id WHERE b.guest_id=? OR b.owner_id=? ORDER BY b.created_at DESC`).all(s.id,s.id));
    for(const b of bookings)b.deposit_cents=depositAmount(b);
    const reviews = (await db.prepare(`SELECT r.*, b.listing_id FROM reviews r JOIN bookings b ON b.id=r.booking_id
      JOIN listings l ON l.id=b.listing_id WHERE l.owner_id=?`).all(s.id));
    return json(res, 200, { listings, bookings, reviews, cardReady:connectReady,merchantCountries:hostCard.card_host?[]:merchantCountries,cardLinked:hostCard.card_enabled==='yes', paypalReady:onlineReady(),sellerLinked:Boolean((await db.prepare('SELECT paypal_merchant_id FROM users WHERE id=?').get(s.id)).paypal_merchant_id),subscription: await subscriptionStatus(s.id) });
  }
  if (req.method === 'POST' && path === '/api/listings') {
    const s = await requireSession(req); const data = await body(req);
    if (await subscriptionStatus(s.id) !== 'active') throw fail(402, 'Un abonnement propriétaire actif est nécessaire pour publier un logement.', 'SUBSCRIPTION_REQUIRED');
    const declaration=listingDeclaration(data);

    
    const title = String(data.title || '').trim().slice(0, 100); let place = String(data.place || '').trim().slice(0, 120);
    const type = String(data.type || ''); const description = String(data.description || '').trim().slice(0, 5000);
    const price = Number(data.price); const images = Array.isArray(data.images) ? data.images.slice(0,3) : [];
    if (title.length < 3 || place.length < 2 || !allowedTypes.has(type) || !Number.isFinite(price) || price < 1 || price > 10000 || description.length < 20) throw fail(400, 'Vérifiez le titre, le lieu, le type, le prix et la description.');
    for (let i=0;i<images.length;i++) images[i]=await checkedPhoto(images[i]);
    const id = randomBytes(12).toString('hex');
    const declared=JSON.parse(declaration);
    if(declared.country!=='FR'){
      const label=new Intl.DisplayNames(['fr'],{type:'region'}).of(declared.country);
      if(!place.endsWith(', '+label))place+=', '+label;
    }
    if(declared.category==='Meublé en France'&&await db.prepare("SELECT id FROM listings WHERE json_extract(declaration_json,'$.registration')=? AND status!='removed'").get(declared.registration))throw fail(409,'Ce numéro est déjà associé à une annonce. Contactez l’équipe pour une correction.');
    (await db.prepare(`INSERT INTO listings(id,owner_id,title,place,type,price_cents,description,image,images_json,created_at,status,declaration_json)
      VALUES(?,?,?,?,?,?,?,?,?,?,'pending',?)`).run(id,s.id,title,place,type,Math.round(price*100),description,images[0]||'',JSON.stringify(images),nowIso(),declaration));

    await db.prepare('UPDATE listings SET paypal_merchant_id=(SELECT paypal_merchant_id FROM users WHERE id=?) WHERE id=?').run(s.id,id);
    return json(res, 201, { listing: await listingRow((await db.prepare('SELECT * FROM listings WHERE id=?').get(id))) });
  }
  if (req.method === 'POST' && path === '/api/subscriptions') {
    const s = await requireSession(req);
    if (await subscriptionStatus(s.id) === 'active') return json(res,200,{active:true});
    return subscribe(s,res);
  }
  if(req.method==='POST'&&path==='/api/listings/annual'){
    const session=await requireSession(req),data=await body(req);
    const row=await db.prepare("SELECT * FROM listings WHERE id=? AND owner_id=? AND status!='removed'").get(String(data.id),session.id);
    const d=JSON.parse(row?.declaration_json||'{}');
    if(d.residence!=='Oui'||!validNumber(d.registration)||data.attestation!==true)throw fail(400,'Vérifiez la déclaration.');
    const quotas=annualDeclaration(data);
    const review=Object.entries(quotas).some(([y,q])=>!d.quotas?.[y]||q.cap!==d.quotas[y].cap||q.outside<d.quotas[y].outside);
    const result=await db.prepare("UPDATE listings SET declaration_json=?,status=CASE WHEN ?=1 AND status='active' THEN 'pending' ELSE status END WHERE id=? AND declaration_json=?").run(JSON.stringify({...d,quotas,updatedAt:nowIso()}),Number(review),row.id,row.declaration_json);
    if(!result.changes)throw fail(409,'Veuillez actualiser la page.');
    return json(res,200,{message:review?'Déclaration transmise pour validation.':'Nuitées actualisées.'});
  }
  if(req.method==='POST'&&path==='/api/subscriptions/cancel'){
    const s=await requireSession(req);const sub=(await db.prepare("SELECT * FROM subscriptions WHERE user_id=? AND status IN ('active','pending','past_due') ORDER BY (status='active') DESC, updated_at DESC LIMIT 1").get(s.id));
    if(sub?.paypal_id?.startsWith('sub_')){
      return json(res,200,await scheduleEnd(s.id,sub.paypal_id));


    }
    if(!sub?.paypal_id)throw fail(404,'Aucun abonnement PayPal actif à résilier.');
    await paypalApi(`/v1/billing/subscriptions/${encodeURIComponent(sub.paypal_id)}/cancel`,'POST',{reason:'Résiliation demandée depuis Échappée belle.'},`eb-cancel-sub-${sub.paypal_id}`);
    return json(res,200,{ok:true,message:'La demande de résiliation a été envoyée à PayPal.'});
  }

  if (req.method === 'POST' && path === '/api/bookings') {
    const s = await requireSession(req); const data = await body(req);
    const listing = (await db.prepare(`SELECT l.* FROM listings l WHERE l.id=? AND l.status='active' AND l.declaration_json IS NOT NULL AND l.owner_id NOT IN (SELECT user_id FROM suspended) AND
      (SELECT status FROM subscriptions WHERE user_id=l.owner_id ORDER BY (status='active') DESC, updated_at DESC LIMIT 1)='active'`).get(String(data.listingId || '')));
    if (!listing) throw fail(404, 'Ce logement n’est plus disponible.');
    if (listing.owner_id === s.id) throw fail(400, 'Vous ne pouvez pas réserver votre propre logement.');
    if(data.direct!==true)throw fail(400,'Actualisez la page pour demander un séjour avec règlement à l’arrivée.');

    const start = String(data.start || ''); const end = String(data.end || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) || end <= start || start < new Date().toISOString().slice(0,10) || ![start,end].every(d=>Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d)) throw fail(400, 'Choisissez des dates valides.');
    await expireRequests();
    const overlap = (await db.prepare(`SELECT id FROM bookings WHERE listing_id=? AND status IN ('pending','confirmed') AND starts_on<? AND ends_on>?`).get(listing.id,end,start));
    if (overlap) throw fail(409, 'Ces dates ne sont plus disponibles.');
    const nights = Math.round((Date.parse(`${end}T00:00:00Z`)-Date.parse(`${start}T00:00:00Z`))/86400000);
    const guests = Number(data.guests); if(!Number.isInteger(guests)||guests<1||guests>JSON.parse(listing.declaration_json).capacity)throw fail(400,"Nombre de voyageurs invalide."); const total = nights*listing.price_cents;
    if (nights < 1 || nights > 90) throw fail(400,'La durée du séjour doit être comprise entre 1 et 90 nuits.');
    const id = randomBytes(12).toString('hex');

    const quota=checkNights(listing,start,end);
    const inserted=(await db.prepare(`INSERT INTO bookings(id,listing_id,guest_id,owner_id,starts_on,ends_on,guests,total_cents,status,platform_fee_cents,created_at,deposit_pct)
      SELECT ?,?,?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM bookings WHERE listing_id=? AND status IN ('pending','confirmed') AND starts_on<? AND ends_on>?)${quota.sql}`).run(id,listing.id,s.id,listing.owner_id,start,end,guests,total,'pending',0,nowIso(),listing.deposit_pct||'0',listing.id,end,start,...quota.args));
    if(!inserted.changes)throw fail(409,'Dates indisponibles ou plafond annuel de location atteint.');
    return json(res,201,{bookingId:id,total:total/100,message:'Demande envoyée. Convenez des conditions par écrit avec votre hôte. Aucun débit.'});
  }

  if(['/api/paypal/onboarding','/api/paypal/seller-return','/api/paypal/order','/api/paypal/settle'].includes(path)&&!onlineReady())throw fail(503,'PayPal indisponible. Le règlement sur place reste possible.');
  if (req.method === 'POST' && path === '/api/paypal/onboarding') {
    const s=await requireSession(req);
    if(process.env.PAYPAL_MARKETPLACE_APPROVED!=='true'||!process.env.PAYPAL_BN_CODE||!process.env.PAYPAL_PLATFORM_MERCHANT_ID)throw fail(503,'La plateforme doit d’abord être approuvée par PayPal pour connecter les comptes vendeurs.');
    if((await body(req)).consent!==true)throw fail(400,'Veuillez confirmer le partage des données nécessaires avec PayPal.');
    const tracking=randomBytes(24).toString('hex');
    const referral=await paypalApi('/v2/customer/partner-referrals','POST',{
      tracking_id:tracking,
      partner_config_override:{return_url:`${BASE_URL}/api/paypal/seller-return?tracking=${tracking}`},
      operations:[{operation:'API_INTEGRATION',api_integration_preference:{rest_api_integration:{integration_method:'PAYPAL',integration_type:'THIRD_PARTY',third_party_details:{features:['PAYMENT','REFUND',...(bookingFee>0?['PARTNER_FEE']:[])]}}}}],
      products:['EXPRESS_CHECKOUT'],legal_consents:[{type:'SHARE_DATA_CONSENT',granted:true}]
    },`eb-onboard-${tracking}`,process.env.PAYPAL_PLATFORM_MERCHANT_ID);
    const actionUrl=referral.links?.find(x=>x.rel==='action_url')?.href;
    if(!safePaypal(actionUrl))throw fail(502,'PayPal n’a pas retourné le lien de connexion vendeur.');
    (await db.prepare('INSERT INTO seller_onboarding(tracking_id,user_id,created_at,expires_at) VALUES(?,?,?,?)').run(tracking,s.id,nowIso(),Date.now()+1000*60*60*24*7));
    return json(res,201,{actionUrl});
  }
  if(req.method==='GET'&&path==='/api/paypal/seller-return'){
    const tracking=url.searchParams.get('tracking')||url.searchParams.get('merchantId');
    const sellerId=url.searchParams.get('merchantIdInPayPal');
    const record=tracking&&(await db.prepare('SELECT * FROM seller_onboarding WHERE tracking_id=? AND expires_at>?').get(tracking,Date.now()));
    if(!/^[A-Za-z0-9]+$/.test(sellerId||'')||!record||record.user_id!==(await requireSession(req)).id||!sellerId||url.searchParams.get('permissionsGranted')!=='true'||url.searchParams.get('isEmailConfirmed')!=='true')throw fail(400,'PayPal n’a pas confirmé la connexion complète du compte vendeur.');
    if(process.env.PAYPAL_MARKETPLACE_APPROVED!=='true'||!process.env.PAYPAL_PLATFORM_MERCHANT_ID)throw fail(503,'La vérification du vendeur attend la validation de la plateforme PayPal.');
    const details=await paypalApi(`/v1/customer/partners/${encodeURIComponent(process.env.PAYPAL_PLATFORM_MERCHANT_ID)}/merchant-integrations/${encodeURIComponent(sellerId)}`,'GET',undefined,undefined,sellerId);
    const scopes=(details.oauth_integrations||[]).flatMap(x=>x.oauth_third_party||[]).flatMap(x=>x.scopes||[]);
    if(details.tracking_id!==tracking||details.merchant_id!==sellerId||details.payments_receivable!==true||details.primary_email_confirmed!==true||!scopes.some(x=>x.endsWith('/payments/realtimepayment'))||!scopes.some(x=>x.endsWith('/payments/refund')))throw fail(403,'PayPal n’a pas encore activé les paiements et autorisations nécessaires pour ce vendeur.');
    (await db.prepare('UPDATE users SET paypal_merchant_id=? WHERE id=? AND paypal_merchant_id IS NULL').run(sellerId,record.user_id));
    await db.prepare('UPDATE listings SET paypal_merchant_id=? WHERE owner_id=? AND paypal_merchant_id IS NULL').run(sellerId,record.user_id);
    (await db.prepare('DELETE FROM seller_onboarding WHERE tracking_id=?').run(tracking));
    res.writeHead(303,{Location:'/?seller=connected','Cache-Control':'no-store'});return res.end();
  }
  if(req.method==='POST'&&path==='/api/paypal/order'){
    const actor=await requireSession(req),data=await body(req);
    const b=await db.prepare("SELECT b.*,l.paypal_merchant_id FROM bookings b JOIN listings l ON b.listing_id=l.id WHERE b.id=? AND b.guest_id=? AND b.status='confirmed' AND b.capture_id IS NULL AND b.deposit_id IS NULL AND b.pay_lock IS NULL AND b.starts_on>? AND l.owner_id NOT IN (SELECT user_id FROM suspended)").get(String(data.id),actor.id,nowIso().slice(0,10));
    if(!b?.paypal_merchant_id||data.cents!==b.total_cents)throw fail(409,'Vérifiez la réservation et son montant.');
    const seller=b.paypal_merchant_id;
    const order=await paypalApi('/v2/checkout/orders','POST',{
     intent:'CAPTURE',purchase_units:[{reference_id:b.id,custom_id:b.id,payee:{merchant_id:seller},amount:{currency_code:'EUR',value:money(b.total_cents)}}],
     application_context:{brand_name:'Échappée belle',user_action:'PAY_NOW',return_url:BASE_URL+'/?pay=approved',cancel_url:BASE_URL+'/?pay=cancel'}
    },randomBytes(16).toString('hex'),seller);
    const url=order.links?.find(l=>l.rel==='approve'||l.rel==='payer-action')?.href;
    if(!safePaypal(url)||!order.id)throw fail(502,'Lien PayPal indisponible.');
    const result=await db.prepare("UPDATE bookings SET paypal_order_id=? WHERE id=? AND deposit_id IS NULL AND status='confirmed' AND pay_lock IS NULL AND capture_id IS NULL AND paypal_order_id IS ?").run(order.id,b.id,b.paypal_order_id);
    if(!result.changes)throw fail(409,'Actualisez votre réservation.');
    return json(res,201,{url});
  }
  if(req.method==='POST'&&path==='/api/paypal/settle'){
    const actor=await requireSession(req),token=String((await body(req)).token||'');
    const b=await db.prepare("SELECT b.*,l.paypal_merchant_id FROM bookings b JOIN listings l ON b.listing_id=l.id WHERE b.paypal_order_id=? AND b.guest_id=? AND b.status='confirmed'").get(token,actor.id);
    if(!b?.paypal_merchant_id)throw fail(409,'Paiement introuvable.');
    if(b.capture_id)return json(res,200,{ok:true});
    const lock=await db.prepare("UPDATE bookings SET pay_lock=? WHERE id=? AND paypal_order_id=? AND status='confirmed' AND capture_id IS NULL AND (pay_lock IS NULL OR pay_lock=?) AND starts_on>?").run(token,b.id,token,token,nowIso().slice(0,10));
    if(!lock.changes)throw fail(409,'Vérifiez le statut du séjour.');
    const pathOrder='/v2/checkout/orders/'+encodeURIComponent(token);
    const order=await paypalApi(pathOrder,'GET',undefined,undefined,b.paypal_merchant_id);
    const unit=order.purchase_units?.[0];
    if(order.id!==token||order.purchase_units?.length!==1||unit?.payee?.merchant_id!==b.paypal_merchant_id||unit?.reference_id!==b.id||unit.amount?.currency_code!=='EUR'||unit.amount.value!==money(b.total_cents))throw fail(409,'Vérification PayPal requise. Ne réglez pas une seconde fois.');
    if(!['APPROVED','COMPLETED'].includes(order.status)){
      if(['VOIDED','CREATED','PAYER_ACTION_REQUIRED'].includes(order.status))await db.prepare('UPDATE bookings SET pay_lock=NULL WHERE id=? AND pay_lock=? AND capture_id IS NULL').run(b.id,token);
      throw fail(409,'Paiement non confirmé. Vérifiez le statut avant de réessayer.');
    }
    const result=order.status==='COMPLETED'?order:await paypalApi(pathOrder+'/capture','POST',{},'eb-'+token,b.paypal_merchant_id);
    const cap=result.purchase_units?.[0]?.payments?.captures?.[0];
    if(!cap?.id||cap.status!=='COMPLETED'||cap.amount?.currency_code!=='EUR'||cap.amount.value!==money(b.total_cents))throw fail(409,'Paiement en vérification. Ne payez pas deux fois.');
    await db.prepare("UPDATE bookings SET capture_id=?,pay_lock=NULL WHERE id=? AND paypal_order_id=? AND capture_id IS NULL").run(cap.id,b.id,token);
    return json(res,200,{ok:true});
  }
  const cancel = path.match(/^\/api\/bookings\/([a-f0-9]+)\/cancel$/);
  if (req.method === 'POST' && cancel) {
    const s=await requireSession(req);const data=await body(req);
    const b=(await db.prepare('SELECT b.*,l.paypal_merchant_id FROM bookings b JOIN listings l ON l.id=b.listing_id WHERE b.id=?').get(cancel[1]));
    if(!b)throw fail(404,'Réservation introuvable.');
    const byGuest=s.id===b.guest_id;const byOwner=s.id===b.owner_id;
    if(!byGuest&&!byOwner)throw fail(403,'Cette réservation ne vous appartient pas.');
    if(!['pending','confirmed'].includes(b.status))throw fail(409,'Cette réservation ne peut plus être annulée.');
    if(b.deposit_id){
      if(!byOwner||!b.card_account||(!b.pay_lock&&b.starts_on<=nowIso().slice(0,10)))throw fail(409,'Contactez le propriétaire pour le remboursement selon votre contrat.');
      if(b.pay_lock!=='refund'){
        const locked=await db.prepare("UPDATE bookings SET pay_lock='refund' WHERE id=? AND status='confirmed' AND pay_lock IS NULL AND deposit_id=? AND capture_id IS ?").run(b.id,b.deposit_id,b.capture_id);
        if(!locked.changes)throw fail(409,'Paiement en cours ou modifié. Actualisez le séjour.');
      }
      const part=depositAmount(b);
      if(!part)throw fail(409,'Montant à vérifier.');
      const sendRefund=async (intent,cents,stage)=>{
        const result=await connectApi('refunds',{payment_intent:intent,amount:String(cents)},b.card_account,'refund-'+stage+'-'+b.id);
        if(!result.id||result.payment_intent!==intent||result.amount!==cents||!['pending','succeeded'].includes(result.status))throw fail(409,'Remboursement à vérifier avec Stripe.');
        return result.id;
      };
      if(!b.deposit_refund){
        b.deposit_refund=await sendRefund(b.deposit_id,part,'deposit');
        await db.prepare("UPDATE bookings SET deposit_refund=? WHERE id=? AND pay_lock='refund'").run(b.deposit_refund,b.id);
      }
      const last=b.capture_id?await sendRefund(b.capture_id,b.total_cents-part,'balance'):b.deposit_refund;
      await db.prepare("UPDATE bookings SET status='cancelled',refund_id=?,refund_cents=?,cancelled_at=?,pay_lock=NULL WHERE id=? AND pay_lock='refund'").run(last,b.capture_id?b.total_cents:part,nowIso(),b.id);
      return json(res,200,{ok:true,message:'Remboursement des montants encaissés demandé.'});
    }
    if(b.pay_lock)throw fail(409,'Paiement en cours de vérification. Ne réglez pas une seconde fois.');
    if(b.capture_id&&(!byOwner||b.starts_on<=nowIso().slice(0,10)))throw fail(409,'Contactez votre cocontractant pour appliquer les conditions écrites et traiter le remboursement en ligne.');
    if(!b.capture_id){
      if(b.status==='confirmed'&&b.starts_on<=nowIso().slice(0,10))throw fail(409,'Séjour commencé. Contactez directement votre interlocuteur.');
      const change=await db.prepare("UPDATE bookings SET status='cancelled',cancelled_at=? WHERE id=? AND status=? AND pay_lock IS NULL AND capture_id IS NULL AND deposit_id IS NULL").run(nowIso(),b.id,b.status);
      if(!change.changes)throw fail(409,'Statut modifié. Actualisez la page.');
      return json(res,200,{ok:true,message:'Annulation enregistrée. Aucun paiement sur le site.'});
    }
    const days=(Date.parse(`${b.starts_on}T12:00:00Z`)-Date.now())/86400000;
    const rate=byOwner?1:(days>=7?1:days>=2?0.5:0);
    const refund=b.capture_id?Math.round(b.total_cents*rate):0;
    if(b.capture_id&&refund>0){
      if(b.card_account){
        const result=await connectApi('refunds',{payment_intent:b.capture_id,amount:String(refund)},b.card_account,'refund-'+b.id);
        if(!result.id||result.payment_intent!==b.capture_id||result.amount!==refund||!['pending','succeeded'].includes(result.status))throw fail(409,'Vérifiez le remboursement auprès de Stripe.');
        await db.prepare("UPDATE bookings SET status='cancelled',refund_id=?,refund_cents=?,cancelled_at=? WHERE id=? AND status='confirmed'").run(result.id,refund,nowIso(),b.id);
        return json(res,200,{ok:true,message:'Remboursement par carte demandé.'});
      }
      const feeRefund=Math.min(b.platform_fee_cents,Math.round(b.platform_fee_cents*rate));
      const result=await paypalApi(`/v2/payments/captures/${encodeURIComponent(b.capture_id)}/refund`,'POST',
        {amount:{currency_code:'EUR',value:money(refund)},...(feeRefund?{payment_instruction:{platform_fees:[{amount:{currency_code:'EUR',value:money(feeRefund)}}]}}:{}),note_to_payer:'Remboursement selon la politique d’annulation Échappée belle.'},`eb-refund-${b.id}`,b.paypal_merchant_id);
      if(!result.id||!['PENDING','COMPLETED'].includes(result.status))throw fail(409,'Remboursement à vérifier avec PayPal.');
      (await db.prepare("UPDATE bookings SET status='cancelled',refund_id=?,refund_cents=?,cancelled_at=? WHERE id=?").run(result.id,refund,nowIso(),b.id));
    }else{
      (await db.prepare("UPDATE bookings SET status='cancelled',refund_cents=0,cancelled_at=? WHERE id=?").run(nowIso(),b.id));
    }
    return json(res,200,{ok:true,refund:refund/100,percent:b.capture_id?Math.round(rate*100):0});
  }
  if(path==='/api/support/latest'&&req.method==='GET'){
    const actor=await requireSession(req);
    const last=await db.prepare('SELECT seq,staff FROM support_chat WHERE user_id=? ORDER BY seq DESC LIMIT 1').get(actor.id);
    return json(res,200,{seq:last?.staff?last.seq:0});
  }
  if(path==='/api/support' && ['GET','POST'].includes(req.method)){
    const actor=await requireSession(req);
    if(req.method==='GET')return json(res,200,await supportThread(actor.id,Number(url.searchParams.get('before')||0),undefined,false));
    const data=await body(req);
    return json(res,200,await supportThread(actor.id,0,data?.message??'',false));
  }
  if (req.method === 'GET' && path === '/api/messages') {
    const s=await requireSession(req);
    const rows=(await db.prepare(`SELECT m.*, u.name sender_name, l.title listing_title FROM messages m
      JOIN users u ON u.id=m.sender_id JOIN listings l ON l.id=m.listing_id
      WHERE m.guest_id=? OR m.owner_id=? ORDER BY m.created_at`).all(s.id,s.id));
    return json(res,200,{messages:rows});
  }
  if (req.method === 'POST' && path === '/api/messages') {
    const s=await requireSession(req);const data=await body(req);const listing=(await db.prepare("SELECT * FROM listings WHERE id=? AND status='active'").get(String(data.listingId||'')));
    if(!listing)throw fail(404,'Logement introuvable.');
    const ownerSide=s.id===listing.owner_id;const guestId=ownerSide?String(data.guestId||''):s.id;
    if(guestId===listing.owner_id)throw fail(400,'Une conversation doit réunir un voyageur et son hôte.');
    const authorized=ownerSide?Boolean((await db.prepare('SELECT id FROM messages WHERE listing_id=? AND guest_id=? AND owner_id=? UNION ALL SELECT id FROM bookings WHERE listing_id=? AND guest_id=? AND owner_id=?').get(listing.id,guestId,listing.owner_id,listing.id,guestId,listing.owner_id))):true;
    if(!authorized)throw fail(403,'Vous devez avoir contacté cet hôte au sujet de ce logement.');
    const text=String(data.text||'').trim();if(!text||text.length>3000)throw fail(400,'Le message doit contenir entre 1 et 3000 caractères.');
    const id=randomBytes(12).toString('hex');(await db.prepare('INSERT INTO messages(id,listing_id,guest_id,owner_id,sender_id,body,created_at) VALUES(?,?,?,?,?,?,?)').run(id,listing.id,guestId,listing.owner_id,s.id,text,nowIso()));
    return json(res,201,{id,listingId:listing.id,guestId,ownerId:listing.owner_id,senderId:s.id,body:text,createdAt:nowIso()});
  }
  if (req.method === 'POST' && path === '/api/reviews') {
    const s=await requireSession(req);const data=await body(req);const booking=(await db.prepare("SELECT * FROM bookings WHERE id=? AND guest_id=? AND status='confirmed'").get(String(data.bookingId||''),s.id));
    if(!booking||Date.parse(`${booking.ends_on}T23:59:59Z`)>Date.now())throw fail(403,'Un avis est possible après un séjour confirmé et terminé.');
    const rating=Number(data.rating);const text=String(data.text||'').trim();if(!Number.isInteger(rating)||rating<1||rating>5||text.length<8||text.length>2000)throw fail(400,'Vérifiez la note et le commentaire.');
    const id=randomBytes(12).toString('hex');try{(await db.prepare('INSERT INTO reviews(id,booking_id,author_id,rating,body,created_at) VALUES(?,?,?,?,?,?)').run(id,booking.id,s.id,rating,text,nowIso()));}catch{throw fail(409,'Un avis existe déjà pour ce séjour.');}
    return json(res,201,{id});
  }
  if (req.method === 'POST' && path === '/api/paypal/webhook') {
    const exactBody=await rawBody(req);let event;try{event=JSON.parse(exactBody);}catch{throw fail(400,'Notification PayPal invalide.');}if(!await verifyWebhook(req,event,exactBody))throw fail(400,'Signature PayPal invalide.');
    if((await db.prepare('SELECT id FROM webhook_events WHERE id=?').get(event.id)))return json(res,200,{ok:true,duplicate:true});
    const resource=event.resource||{};const paypalId=resource.id||resource.billing_agreement_id;
    if(event.event_type?.startsWith('BILLING.SUBSCRIPTION.')&&paypalId){
      const state=({ 'BILLING.SUBSCRIPTION.ACTIVATED':'active','BILLING.SUBSCRIPTION.CANCELLED':'cancelled','BILLING.SUBSCRIPTION.SUSPENDED':'suspended','BILLING.SUBSCRIPTION.EXPIRED':'expired','BILLING.SUBSCRIPTION.PAYMENT.FAILED':'past_due' })[event.event_type];
      if(state){const owner=(await db.prepare('SELECT user_id FROM subscriptions WHERE paypal_id=?').get(paypalId));(await db.prepare('UPDATE subscriptions SET status=?,updated_at=? WHERE paypal_id=?').run(state,nowIso(),paypalId));if(owner)(await db.prepare("UPDATE listings SET status=? WHERE owner_id=?").run(state==='active'?'active':'suspended',owner.user_id));}
    }
    if(event.event_type==='PAYMENT.CAPTURE.COMPLETED'){
      const orderId=resource.supplementary_data?.related_ids?.order_id;const id=resource.id;
      const booking=orderId&&(await db.prepare("SELECT * FROM bookings WHERE paypal_order_id=? AND status='confirmed' AND capture_id IS NULL AND pay_lock IS NOT NULL").get(orderId));
      if(booking&&id&&resource.amount?.currency_code==='EUR'&&Number(resource.amount.value)===booking.total_cents/100){(await db.prepare("UPDATE bookings SET pay_lock=NULL,capture_id=? WHERE id=? AND status='confirmed' AND capture_id IS NULL").run(id,booking.id));}
    }
    if(event.event_type==='PAYMENT.CAPTURE.DENIED'){
      const orderId=resource.supplementary_data?.related_ids?.order_id;
      if(orderId)(await db.prepare("UPDATE bookings SET pay_lock=NULL WHERE paypal_order_id=? AND capture_id IS NULL").run(orderId));
    }
    if(event.event_type==='PAYMENT.CAPTURE.REFUNDED'&&resource.id){
      const captureId=resource.supplementary_data?.related_ids?.capture_id||resource.links?.find(l=>l.rel==='up')?.href?.split('/').pop();
      const cents=Math.round(Number(resource.amount?.value)*100);
      if(captureId&&resource.amount?.currency_code==='EUR'&&Number.isSafeInteger(cents)&&cents>0)
        await db.prepare("UPDATE bookings SET status='cancelled',refund_id=?,refund_cents=?,cancelled_at=? WHERE capture_id=? AND refund_cents=0 AND total_cents>=?").run(resource.id,cents,nowIso(),captureId,cents);
    }
    (await db.prepare('INSERT INTO webhook_events(id,received_at) VALUES(?,?)').run(event.id,nowIso()));
    return json(res,200,{ok:true});
  }
  return serveStatic(req,res,path);
}

async function createSession(res,userId,user) {
  if(await db.prepare('SELECT 1 FROM suspended WHERE user_id=?').get(userId))throw fail(403,'Compte suspendu.');
  const raw=randomBytes(32).toString('base64url');const csrf=randomBytes(24).toString('base64url');const expires=Date.now()+SESSION_TTL_MS;
  (await db.prepare('INSERT INTO sessions(token_hash,csrf,user_id,expires_at) VALUES(?,?,?,?)').run(hash(raw),csrf,userId,expires));
  return json(res,200,{user,csrf,subscription:await subscriptionStatus(userId)},{'Set-Cookie':cookie(raw,Math.floor(SESSION_TTL_MS/1000))});
}

async function serveStatic(req,res,path) {
  if(!['GET','HEAD'].includes(req.method))return json(res,404,{error:'Route introuvable.'});
  if(path==='/echappee-belle.mp4'){
    const file=resolve(PUBLIC_DIR,'echappee-belle.mp4');
    const {size}=await stat(file);
    const headers={'Content-Type':'video/mp4','Accept-Ranges':'bytes','Cache-Control':'public, max-age=86400'};
    const range=req.method==='GET' && /^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'');
    let start=0,end=size-1;
    if(range){
      start=range[1]?Number(range[1]):Math.max(0,size-Number(range[2]));
      if(range[1] && range[2])end=Math.min(end,Number(range[2]));
      if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+size});return res.end();}
      headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
    }
    res.writeHead(range?206:200,{...headers,'Content-Length':end-start+1});
    if(req.method==='HEAD')return res.end();
    const stream=createReadStream(file,{start,end});
    res.once('close',()=>stream.destroy());
    stream.on('error',()=>res.destroy()).pipe(res);
    return;
  }
  const requested=path==='/'?'/index.html':path;
  const file=resolve(PUBLIC_DIR,`.${decodeURIComponent(requested)}`);
  if(file!==PUBLIC_DIR&&!file.startsWith(`${PUBLIC_DIR}${sep}`))return json(res,400,{error:'Adresse invalide.'});
  try{
    const info=await stat(file);if(!info.isFile())throw new Error('not a file');
    const data=await readFile(file);res.writeHead(200,{'Content-Type':mimeTypes[extname(file).toLowerCase()]||'application/octet-stream','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; object-src 'none'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",'Referrer-Policy':'no-referrer'});res.end(req.method==='HEAD'?undefined:data);
  }catch{return json(res,404,{error:'Page introuvable.'});}
}

const windows=new Map();
const artCache=new Map(),artSources=["https://images.unsplash.com/photo-1571896349842-33c89424de2d?fm=jpg&fit=crop&w=1200&h=630","https://images.unsplash.com/photo-1571896349842-33c89424de2d?fm=jpg&fit=crop&w=1400&q=90","https://images.unsplash.com/photo-1534528741775-53994a69daeb?fm=jpg&fit=crop&w=80&q=80","https://images.unsplash.com/photo-1500648767791-00dcc994a43e?fm=jpg&fit=crop&w=80&q=80","https://images.unsplash.com/photo-1531123897727-8f129e1688ce?fm=jpg&fit=crop&w=80&q=80","https://images.unsplash.com/photo-1510414842594-a61c69b5ae57?fm=jpg&fit=crop&w=1200&q=90"];
setInterval(()=>{
  const now=Date.now();
  for (const [key,bucket] of loginWindows) if(bucket.until<=now) loginWindows.delete(key);
  for (const [key,times] of windows) if(times.at(-1)<=now-60000) windows.delete(key);
},60000).unref();
const server=http.createServer({headersTimeout:15000,requestTimeout:60000},async(req,res)=>{
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=(), usb=()');
  res.setHeader('Cross-Origin-Opener-Policy','same-origin-allow-popups');
  res.setHeader('Referrer-Policy','no-referrer');
  if(BASE_URL.startsWith('https://')) res.setHeader('Strict-Transport-Security','max-age=31536000');
  if(req.method==='POST' && req.headers['sec-fetch-site']==='cross-site')
    return json(res,403,{error:'Origine non autorisée.'});
  const ip=req.socket.remoteAddress||'unknown';const now=Date.now();const bucket=windows.get(ip)||[];const recent=bucket.filter(t=>now-t<60_000);if(recent.length>=120)return json(res,429,{error:'Trop de requêtes. Réessayez dans une minute.'});recent.push(now);windows.set(ip,recent);
  try{await route(req,res);}catch(error){const status=error.status||500;if(status>=500)console.error(error);if(!res.headersSent)json(res,status,{error:status>=500?"Service temporairement indisponible.":error.message||'Une erreur est survenue.',code:error.code});else res.end();}
});
server.listen(PORT,HOST,()=>console.log(`Échappée belle écoute sur ${BASE_URL} (${PAYPAL_MODE} PayPal; stockage configuré).`));

process.on('SIGINT',()=>{db.close();server.close(()=>process.exit(0));});
process.on('SIGTERM',()=>{db.close();server.close(()=>process.exit(0));});
