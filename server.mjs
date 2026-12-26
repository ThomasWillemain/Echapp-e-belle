import http from 'node:http';
import { randomBytes, createHmac, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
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
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > BODY_LIMIT) throw fail(413, 'La requête est trop volumineuse.');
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
    FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=?`).get(hash(raw)));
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

async function listingRow(row) {
  const owner = (await db.prepare('SELECT name FROM users WHERE id=?').get(row.owner_id));
  const review = (await db.prepare(`SELECT AVG(r.rating) rating, COUNT(*) count FROM reviews r
    JOIN bookings b ON b.id=r.booking_id WHERE b.listing_id=?`).get(row.id));
  return { id: row.id, title: row.title, place: row.place, type: row.type, price: row.price_cents / 100,
    rating: review.count ? Number(review.rating).toFixed(2) : 'Nouveau', reviews: review.count,
    tag: '', img: row.image, images: JSON.parse(row.images_json), desc: row.description, owner: owner?.name || 'Hôte' };
}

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
  (await db.prepare('INSERT INTO subscriptions VALUES(?,?,?,?,?) ON CONFLICT(paypal_id) DO UPDATE SET status=excluded.status,updated_at=excluded.updated_at').run(randomBytes(12).toString('hex'),owner,id,status,nowIso()));
  (await db.prepare('INSERT OR IGNORE INTO webhook_events VALUES(?,?)').run(event.id,nowIso()));
  return done();
}

const guides = {
  '/sejours': {
    label:'Guide des séjours', title:'Choisir sa location de vacances',
    intro:'Bord de mer, île, campagne ou montagne ? Comparez les logements selon vos trajets, votre budget et le rythme de vos vacances.',
    sections:[
      ['Pour partir à pied','En bord de mer, demandez à votre hôte le temps de marche réel jusqu’à la plage. Sur une île, vérifiez aussi les horaires du dernier bateau et la distance entre le débarcadère et le logement.'],
      ['Pour séjourner au vert','En montagne, repérez le départ des sentiers et les accès en hiver. À la campagne, vérifiez la distance des commerces et les possibilités de stationnement si vous arrivez tard.'],
      ['Pour comparer deux annonces','Sélectionnez le même nombre de voyageurs et les mêmes dates. Pour trois nuits à 80 € la nuit, comptez 240 € avant les éventuels frais indiqués. Vérifiez le total, les couchages et les conditions d’annulation avant de vous engager.']
    ], action:'Explorer les séjours', target:'sejours'
  },
  '/devenir-hote': {
    label:'Guide des hôtes', title:'Publier une location de vacances',
    intro:'Préparez votre annonce sur Échappée belle, fixez votre tarif à la nuit et organisez votre calendrier de location.',
    sections:[
      ['Montrez le logement pièce par pièce','Commencez par une vue d’ensemble en lumière naturelle. Ajoutez une photo de chaque couchage et de la salle de bains. Indiquez si la terrasse ou le jardin est partagé.'],
      ['Précisez les détails pratiques','Un canapé convertible dans le salon et une chambre fermée ne répondent pas aux mêmes besoins. Décrivez la répartition des lits, les escaliers et le trajet depuis le stationnement.'],
      ['Préparez la mise en ligne','Vérifiez votre prix par nuit et bloquez les dates indisponibles. L’abonnement hôte coûte 10 € par mois via Stripe. Il est distinct du paiement des séjours par les voyageurs.']
    ], action:'Accéder à la création d’annonce', target:'hotes'
  }
};
const guideLinks=Object.entries(guides).map(([path,g])=>`<a href="${path}">${g.label}</a>`).join(' ');
function guidePage(g,canonical){
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${g.title} | Échappée belle</title><link rel="canonical" href="${canonical}"><meta name="description" content="${g.intro}">
<style>body{max-width:740px;margin:auto;padding:5vw 6vw;background:#f4f8f6;color:#163c46;font:17px/1.65 system-ui}a{color:#126861;font-weight:650}nav{display:flex;flex-wrap:wrap;gap:1em;font-size:14px;border-bottom:1px solid #cddfda;padding-bottom:20px}nav a:first-child{margin-right:auto;font-size:19px;text-decoration:none}h1{font-size:clamp(36px,6vw,62px);letter-spacing:-.055em;line-height:1.06;margin-bottom:16px}main>p{font-size:20px;color:#37625e}h2{font-size:22px;line-height:1.25;margin:32px 0 0}section p{margin-top:8px}main>a{display:inline-block;margin:16px 0;padding:13px 22px;color:white;background:#167b76;border-radius:28px;text-decoration:none}</style></head>
<body><nav><a href="/">↗ Échappée belle</a>${guideLinks}</nav><main><h1>${g.title}</h1><p>${g.intro}</p>
${g.sections.map(([title,body])=>`<section><h2>${title}</h2><p>${body}</p></section>`).join('')}
<a href="/#${g.target}">${g.action} ↗</a></main></body></html>`;
}

async function route(req, res) {
  const url = new URL(req.url, BASE_URL);
  const path = url.pathname;
  const origin='https://echappee-belle.onrender.com';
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
    const google=process.env.GOOGLE_SITE_VERIFICATION;
    if(google&&/^[\w-]+$/.test(google))html=html.replace('</head>','<meta name="google-site-verification" content="'+google+'"></head>');
    if(!remote)html=html.replace('<body>','<body><aside style="background:#143f40;color:white;text-align:center;padding:9px;font:14px system-ui">Démo gratuite · Données temporaires · Paiements désactivés · Utilisez des données fictives</aside>');
    else if(!stripeReady())html=html.replace('<body>','<body><aside style="text-align:center;padding:8px">Abonnements en cours de configuration · Paiements indisponibles</aside>');
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'self' https: data:; style-src 'self' 'unsafe-inline' https:; script-src 'self' 'unsafe-inline' https:; connect-src 'self'; base-uri 'self'; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff'});
    return res.end(html);
  }
  if(!remote && req.method==='POST' && /^\/api\/(subscriptions|bookings|stripe|paypal)(\/|$)/.test(path))throw fail(403,'Paiements désactivés en démonstration.');

 if(req.method==='POST' && path==='/api/stripe/webhook')return stripeHook(req,res);
  if (req.method === 'GET' && path === '/api/health') {
    return json(res, 200, { ok: true, paymentsConfigured: Boolean(PAYPAL_CLIENT_ID && PAYPAL_CLIENT_SECRET), mode: PAYPAL_MODE,
      marketplaceApproved: process.env.PAYPAL_MARKETPLACE_APPROVED === 'true', subscriptionPlanConfigured: stripeReady(), monthlyPlanVerified });
  }
  if (req.method === 'GET' && path === '/api/me') {
    const s = await currentSession(req);
    const user=s?(await db.prepare('SELECT paypal_merchant_id FROM users WHERE id=?').get(s.id)):null;
    return json(res, 200, { user: s ? publicUser(s) : null, csrf: s?.csrf || null, subscription: s ? await subscriptionStatus(s.id) : 'inactive', paypalSellerConnected:Boolean(user?.paypal_merchant_id) });
  }
  if (req.method === 'POST' && path === '/api/auth/register') {
    const data = await body(req);
    const name = String(data.name || '').trim().slice(0, 80);
    const email = String(data.email || '').trim().toLowerCase();
    const password = String(data.password || '');
    if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || password.length > 200) {
      throw fail(400, 'Indiquez un prénom, une adresse e-mail valide et un code d’au moins 12 caractères.');
    }
    const id = randomBytes(16).toString('hex');
    const salt = randomBytes(16).toString('hex');
    const passwordHash = (await scrypt(password, salt, 64)).toString('hex');
    try { (await db.prepare('INSERT INTO users(id,email,name,salt,password_hash,created_at) VALUES(?,?,?,?,?,?)').run(id,email,name,salt,passwordHash,nowIso())); }
    catch { throw fail(409, 'Un compte existe déjà pour cette adresse.'); }
    return await createSession(res, id, { id, email, name });
  }
  if (req.method === 'POST' && path === '/api/auth/login') {
    const data = await body(req);
    const email = String(data.email || '').trim().toLowerCase();
    const password = String(data.password || '');
    const user = (await db.prepare('SELECT * FROM users WHERE email=?').get(email));
    const candidate = await scrypt(password, user?.salt || 'invalid-user-salt', 64);
    const expected = user ? Buffer.from(user.password_hash, 'hex') : Buffer.alloc(64);
    if (!user || !timingSafeEqual(candidate, expected)) throw fail(401, 'Adresse e-mail ou code incorrect.');
    return await createSession(res, user.id, publicUser(user));
  }
  if (req.method === 'POST' && path === '/api/auth/logout') {
    const session = await requireSession(req);
    (await db.prepare('DELETE FROM sessions WHERE token_hash=?').run(session.token_hash));
    return json(res, 200, { ok: true }, { 'Set-Cookie': cookie('', 0) });
  }
  if (req.method === 'GET' && path === '/api/listings') {
    const rows = (await db.prepare(`SELECT l.* FROM listings l WHERE l.status='active' AND
      (SELECT status FROM subscriptions WHERE user_id=l.owner_id ORDER BY (status='active') DESC, updated_at DESC LIMIT 1)='active'
      ORDER BY l.created_at DESC`).all());
    return json(res, 200, { listings: await Promise.all(rows.map(listingRow)) });
  }
  if (req.method === 'GET' && path === '/api/dashboard') {
    const s = await requireSession(req);
    const listings = await Promise.all((await db.prepare('SELECT * FROM listings WHERE owner_id=? ORDER BY created_at DESC').all(s.id)).map(listingRow));
    const bookings = (await db.prepare(`SELECT b.*, l.title listing_title, l.place, g.name guest_name, g.email guest_email,
      o.name owner_name FROM bookings b JOIN listings l ON l.id=b.listing_id JOIN users g ON g.id=b.guest_id
      JOIN users o ON o.id=b.owner_id WHERE b.guest_id=? OR b.owner_id=? ORDER BY b.created_at DESC`).all(s.id,s.id));
    const reviews = (await db.prepare(`SELECT r.*, b.listing_id FROM reviews r JOIN bookings b ON b.id=r.booking_id
      JOIN listings l ON l.id=b.listing_id WHERE l.owner_id=?`).all(s.id));
    return json(res, 200, { listings, bookings, reviews, subscription: await subscriptionStatus(s.id) });
  }
  if (req.method === 'POST' && path === '/api/listings') {
    const s = await requireSession(req); const data = await body(req);
    if (await subscriptionStatus(s.id) !== 'active') throw fail(402, 'Un abonnement propriétaire actif est nécessaire pour publier un logement.', 'SUBSCRIPTION_REQUIRED');
    const seller=(await db.prepare('SELECT paypal_merchant_id FROM users WHERE id=?').get(s.id));
    
    const title = String(data.title || '').trim().slice(0, 100); const place = String(data.place || '').trim().slice(0, 120);
    const type = String(data.type || ''); const description = String(data.description || '').trim().slice(0, 5000);
    const price = Number(data.price); const images = Array.isArray(data.images) ? data.images.slice(0,3) : [];
    if (title.length < 3 || place.length < 2 || !allowedTypes.has(type) || !Number.isFinite(price) || price < 1 || price > 10000 || description.length < 20) throw fail(400, 'Vérifiez le titre, le lieu, le type, le prix et la description.');
    if (images.some(x => typeof x !== 'string' || x.length > 3_000_000 || (!x.startsWith('data:image/') && !/^https:\/\//.test(x)))) throw fail(400, 'Une photo a un format ou une taille non valide.');
    const id = randomBytes(12).toString('hex');
    (await db.prepare(`INSERT INTO listings(id,owner_id,title,place,type,price_cents,description,image,images_json,created_at)
      VALUES(?,?,?,?,?,?,?,?,?,?)`).run(id,s.id,title,place,type,Math.round(price*100),description,images[0]||'',JSON.stringify(images),nowIso()));
    (await db.prepare('UPDATE listings SET paypal_merchant_id=? WHERE id=?').run(seller?.paypal_merchant_id||null,id));
    return json(res, 201, { listing: await listingRow((await db.prepare('SELECT * FROM listings WHERE id=?').get(id))) });
  }
  if (req.method === 'POST' && path === '/api/subscriptions') {
    const s = await requireSession(req);
    if (await subscriptionStatus(s.id) === 'active') return json(res,200,{active:true});
    return subscribe(s,res);
  }
  if(req.method==='POST'&&path==='/api/subscriptions/cancel'){
    const s=await requireSession(req);const sub=(await db.prepare("SELECT * FROM subscriptions WHERE user_id=? AND status IN ('active','pending','past_due') ORDER BY (status='active') DESC, updated_at DESC LIMIT 1").get(s.id));
    if(sub?.paypal_id?.startsWith('sub_')){
      await stripe('subscriptions/'+sub.paypal_id,{cancel_at_period_end:'true'});
      return json(res,200,{message:'Résiliation enregistrée pour la fin de la période payée.'});
    }
    if(!sub?.paypal_id)throw fail(404,'Aucun abonnement PayPal actif à résilier.');
    await paypalApi(`/v1/billing/subscriptions/${encodeURIComponent(sub.paypal_id)}/cancel`,'POST',{reason:'Résiliation demandée depuis Échappée belle.'},`eb-cancel-sub-${sub.paypal_id}`);
    return json(res,200,{ok:true,message:'La demande de résiliation a été envoyée à PayPal.'});
  }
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
    if(!actionUrl)throw fail(502,'PayPal n’a pas retourné le lien de connexion vendeur.');
    (await db.prepare('INSERT INTO seller_onboarding(tracking_id,user_id,created_at,expires_at) VALUES(?,?,?,?)').run(tracking,s.id,nowIso(),Date.now()+1000*60*60*24*7));
    return json(res,201,{actionUrl});
  }
  if(req.method==='GET'&&path==='/api/paypal/seller-return'){
    const tracking=url.searchParams.get('tracking')||url.searchParams.get('merchantId');
    const sellerId=url.searchParams.get('merchantIdInPayPal');
    const record=tracking&&(await db.prepare('SELECT * FROM seller_onboarding WHERE tracking_id=? AND expires_at>?').get(tracking,Date.now()));
    if(!record||record.user_id!==(await requireSession(req)).id||!sellerId||url.searchParams.get('permissionsGranted')!=='true'||url.searchParams.get('isEmailConfirmed')!=='true')throw fail(400,'PayPal n’a pas confirmé la connexion complète du compte vendeur.');
    if(process.env.PAYPAL_MARKETPLACE_APPROVED!=='true'||!process.env.PAYPAL_PLATFORM_MERCHANT_ID)throw fail(503,'La vérification du vendeur attend la validation de la plateforme PayPal.');
    const details=await paypalApi(`/v1/customer/partners/${encodeURIComponent(process.env.PAYPAL_PLATFORM_MERCHANT_ID)}/merchant-integrations/${encodeURIComponent(sellerId)}`,'GET',undefined,undefined,sellerId);
    const scopes=(details.oauth_integrations||[]).flatMap(x=>x.oauth_third_party||[]).flatMap(x=>x.scopes||[]);
    if(details.tracking_id!==tracking||details.merchant_id!==sellerId||details.payments_receivable!==true||details.primary_email_confirmed!==true||!scopes.some(x=>x.endsWith('/payments/realtimepayment'))||!scopes.some(x=>x.endsWith('/payments/refund')))throw fail(403,'PayPal n’a pas encore activé les paiements et autorisations nécessaires pour ce vendeur.');
    (await db.prepare('UPDATE users SET paypal_merchant_id=? WHERE id=?').run(sellerId,record.user_id));
    await db.prepare('UPDATE listings SET paypal_merchant_id=? WHERE owner_id=? AND paypal_merchant_id IS NULL').run(sellerId,record.user_id);
    (await db.prepare('DELETE FROM seller_onboarding WHERE tracking_id=?').run(tracking));
    res.writeHead(303,{Location:'/?seller=connected','Cache-Control':'no-store'});return res.end();
  }
  if (req.method === 'POST' && path === '/api/bookings') {
    const s = await requireSession(req); const data = await body(req);
    const listing = (await db.prepare(`SELECT l.* FROM listings l WHERE l.id=? AND l.status='active' AND
      (SELECT status FROM subscriptions WHERE user_id=l.owner_id ORDER BY (status='active') DESC, updated_at DESC LIMIT 1)='active'`).get(String(data.listingId || '')));
    if (!listing) throw fail(404, 'Ce logement n’est plus disponible.');
    if (listing.owner_id === s.id) throw fail(400, 'Vous ne pouvez pas réserver votre propre logement.');
    if (!listing.paypal_merchant_id) throw fail(503, 'Le propriétaire doit connecter son compte vendeur PayPal avant de recevoir une réservation.', 'SELLER_NOT_ONBOARDED');
    if (process.env.PAYPAL_MARKETPLACE_APPROVED !== 'true' || !process.env.PAYPAL_BN_CODE || !process.env.PAYPAL_PLATFORM_MERCHANT_ID || !process.env.PAYPAL_WEBHOOK_ID) throw fail(503, 'Les paiements avec versement automatique attendent l’approbation PayPal de la plateforme et la configuration des notifications.', 'MARKETPLACE_NOT_READY');
    const start = String(data.start || ''); const end = String(data.end || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) || end <= start || start < new Date().toISOString().slice(0,10)) throw fail(400, 'Choisissez des dates valides.');
    (await db.prepare("UPDATE bookings SET status='expired' WHERE status='pending' AND created_at<?").run(new Date(Date.now()-30*60*1000).toISOString()));
    const overlap = (await db.prepare(`SELECT id FROM bookings WHERE listing_id=? AND status IN ('pending','confirmed') AND starts_on<? AND ends_on>?`).get(listing.id,end,start));
    if (overlap) throw fail(409, 'Ces dates ne sont plus disponibles.');
    const nights = Math.round((Date.parse(`${end}T00:00:00Z`)-Date.parse(`${start}T00:00:00Z`))/86400000);
    const guests = Math.max(1,Math.min(16,Number(data.guests)||1)); const total = nights*listing.price_cents;
    if (nights < 1 || nights > 90) throw fail(400,'La durée du séjour doit être comprise entre 1 et 90 nuits.');
    const id = randomBytes(12).toString('hex');
    const percent = bookingFee;
    if (!Number.isFinite(percent) || percent < 0 || percent > 30) throw fail(503,'La commission doit être définie entre 0 et 30 %.');
    const fee = Math.round(total*percent/100);
    const inserted=(await db.prepare(`INSERT INTO bookings(id,listing_id,guest_id,owner_id,starts_on,ends_on,guests,total_cents,status,platform_fee_cents,created_at)
      SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM bookings WHERE listing_id=? AND status IN ('pending','confirmed') AND starts_on<? AND ends_on>?)`).run(id,listing.id,s.id,listing.owner_id,start,end,guests,total,'pending',fee,nowIso(),listing.id,end,start));
    if(!inserted.changes)throw fail(409,'Ces dates ne sont plus disponibles.');
    let order;
    try { order=await paypalApi('/v2/checkout/orders','POST',{
      intent:'CAPTURE', purchase_units:[{ reference_id:id, custom_id:id,
        payee:{merchant_id:listing.paypal_merchant_id},
        amount:{currency_code:'EUR',value:money(total)},
        payment_instruction:{disbursement_mode:'INSTANT',...(fee?{platform_fees:[{amount:{currency_code:'EUR',value:money(fee)}}]}:{})},
        description:`Séjour ${listing.title} · ${nights} nuit(s)` }],
      application_context:{brand_name:'Échappée belle',user_action:'PAY_NOW',return_url:`${BASE_URL}/paypal/booking-return`,cancel_url:`${BASE_URL}/paypal/booking-cancel?bookingId=${id}`}
    },`eb-booking-${id}`,listing.paypal_merchant_id); }
    catch(error){(await db.prepare("UPDATE bookings SET status='cancelled',cancelled_at=? WHERE id=? AND status='pending'").run(nowIso(),id));throw error;}
    const approve = order.links?.find(x=>x.rel==='approve')?.href;
    if (!approve){(await db.prepare("UPDATE bookings SET status='cancelled',cancelled_at=? WHERE id=?").run(nowIso(),id));throw fail(502,'PayPal n’a pas retourné de lien de paiement.');}
    (await db.prepare('UPDATE bookings SET paypal_order_id=? WHERE id=?').run(order.id,id));
    return json(res,201,{bookingId:id,approvalUrl:approve,total:total/100});
  }
  if(req.method==='GET' && path==='/paypal/booking-cancel'){
    const s=await requireSession(req);
    await db.prepare("UPDATE bookings SET status='cancelled',cancelled_at=? WHERE id=? AND guest_id=? AND status='pending' AND capture_id IS NULL").run(nowIso(),url.searchParams.get('bookingId')||'',s.id);
    res.writeHead(303,{Location:'/?booking=cancelled','Cache-Control':'no-store'});return res.end();
  }
  if (req.method === 'GET' && path === '/paypal/booking-return') {
    const s = await requireSession(req); const orderId=url.searchParams.get('token');
    const booking=(await db.prepare("SELECT b.*,l.paypal_merchant_id FROM bookings b JOIN listings l ON l.id=b.listing_id WHERE b.paypal_order_id=? AND b.guest_id=? AND b.status='pending'").get(orderId,s.id));
    if(!booking)throw fail(404,'Réservation ou paiement introuvable.');
    const capture=await paypalApi(`/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`,'POST',{},`eb-capture-${booking.id}`,booking.paypal_merchant_id);
    const cap=capture.purchase_units?.[0]?.payments?.captures?.[0];
    if(capture.status!=='COMPLETED'||cap?.status!=='COMPLETED'||!cap?.id||cap.amount?.currency_code!=='EUR'||Number(cap.amount.value)!==booking.total_cents/100)throw fail(502,'PayPal n’a pas confirmé le montant attendu. La réservation reste en attente.');
    (await db.prepare("UPDATE bookings SET status='confirmed',capture_id=? WHERE id=? AND status='pending'").run(cap.id,booking.id));
    res.writeHead(303,{Location:'/?booking=confirmed', 'Cache-Control':'no-store'});return res.end();
  }
  const cancel = path.match(/^\/api\/bookings\/([a-f0-9]+)\/cancel$/);
  if (req.method === 'POST' && cancel) {
    const s=await requireSession(req);const data=await body(req);
    const b=(await db.prepare('SELECT b.*,l.paypal_merchant_id FROM bookings b JOIN listings l ON l.id=b.listing_id WHERE b.id=?').get(cancel[1]));
    if(!b)throw fail(404,'Réservation introuvable.');
    const byGuest=s.id===b.guest_id;const byOwner=s.id===b.owner_id;
    if(!byGuest&&!byOwner)throw fail(403,'Cette réservation ne vous appartient pas.');
    if(!['pending','confirmed'].includes(b.status))throw fail(409,'Cette réservation ne peut plus être annulée.');
    const days=(Date.parse(`${b.starts_on}T12:00:00Z`)-Date.now())/86400000;
    const rate=byOwner?1:(days>=7?1:days>=2?0.5:0);
    const refund=Math.round(b.total_cents*rate);
    if(b.capture_id&&refund>0){
      const feeRefund=Math.min(b.platform_fee_cents,Math.round(b.platform_fee_cents*rate));
      const result=await paypalApi(`/v2/payments/captures/${encodeURIComponent(b.capture_id)}/refund`,'POST',
        {amount:{currency_code:'EUR',value:money(refund)},...(feeRefund?{payment_instruction:{platform_fees:[{amount:{currency_code:'EUR',value:money(feeRefund)}}]}}:{}),note_to_payer:'Remboursement selon la politique d’annulation Échappée belle.'},`eb-refund-${b.id}`,b.paypal_merchant_id);
      (await db.prepare("UPDATE bookings SET status='cancelled',refund_id=?,refund_cents=?,cancelled_at=? WHERE id=?").run(result.id,refund,nowIso(),b.id));
    }else{
      (await db.prepare("UPDATE bookings SET status='cancelled',refund_cents=0,cancelled_at=? WHERE id=?").run(nowIso(),b.id));
    }
    return json(res,200,{ok:true,refund:refund/100,percent:Math.round(rate*100)});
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
    const authorized=ownerSide?Boolean((await db.prepare('SELECT id FROM messages WHERE listing_id=? AND guest_id=? AND owner_id=?').get(listing.id,guestId,listing.owner_id))):true;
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
      const booking=orderId&&(await db.prepare("SELECT * FROM bookings WHERE paypal_order_id=? AND status='pending'").get(orderId));
      if(booking&&id&&resource.amount?.currency_code==='EUR'&&Number(resource.amount.value)===booking.total_cents/100){(await db.prepare("UPDATE bookings SET status='confirmed',capture_id=? WHERE id=? AND status='pending'").run(id,booking.id));}
    }
    if(event.event_type==='PAYMENT.CAPTURE.DENIED'){
      const orderId=resource.supplementary_data?.related_ids?.order_id;
      if(orderId)(await db.prepare("UPDATE bookings SET status='cancelled',cancelled_at=? WHERE paypal_order_id=? AND status='pending'").run(nowIso(),orderId));
    }
    if(event.event_type==='PAYMENT.CAPTURE.REFUNDED'&&resource.id){
      (await db.prepare("UPDATE bookings SET status='cancelled',refund_id=?,refund_cents=total_cents,cancelled_at=? WHERE capture_id=?").run(event.id,nowIso(),resource.id));
    }
    (await db.prepare('INSERT INTO webhook_events(id,received_at) VALUES(?,?)').run(event.id,nowIso()));
    return json(res,200,{ok:true});
  }
  return serveStatic(req,res,path);
}

async function createSession(res,userId,user) {
  const raw=randomBytes(32).toString('base64url');const csrf=randomBytes(24).toString('base64url');const expires=Date.now()+SESSION_TTL_MS;
  (await db.prepare('INSERT INTO sessions(token_hash,csrf,user_id,expires_at) VALUES(?,?,?,?)').run(hash(raw),csrf,userId,expires));
  return json(res,200,{user,csrf,subscription:await subscriptionStatus(userId)},{'Set-Cookie':cookie(raw,Math.floor(SESSION_TTL_MS/1000))});
}

async function serveStatic(req,res,path) {
  if(!['GET','HEAD'].includes(req.method))return json(res,404,{error:'Route introuvable.'});
  const requested=path==='/'?'/index.html':path;
  const file=resolve(PUBLIC_DIR,`.${decodeURIComponent(requested)}`);
  if(file!==PUBLIC_DIR&&!file.startsWith(`${PUBLIC_DIR}${sep}`))return json(res,400,{error:'Adresse invalide.'});
  try{
    const info=await stat(file);if(!info.isFile())throw new Error('not a file');
    const data=await readFile(file);res.writeHead(200,{'Content-Type':mimeTypes[extname(file).toLowerCase()]||'application/octet-stream','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self' https: data:; img-src 'self' https: data:; style-src 'self' 'unsafe-inline' https:; script-src 'self' 'unsafe-inline' https:; connect-src 'self'; base-uri 'self'; frame-ancestors 'none'",'Referrer-Policy':'strict-origin-when-cross-origin'});res.end(req.method==='HEAD'?undefined:data);
  }catch{return json(res,404,{error:'Page introuvable.'});}
}

const windows=new Map();
const server=http.createServer(async(req,res)=>{
  const ip=req.socket.remoteAddress||'unknown';const now=Date.now();const bucket=windows.get(ip)||[];const recent=bucket.filter(t=>now-t<60_000);if(recent.length>=120)return json(res,429,{error:'Trop de requêtes. Réessayez dans une minute.'});recent.push(now);windows.set(ip,recent);
  try{await route(req,res);}catch(error){const status=error.status||500;if(status>=500)console.error(error);if(!res.headersSent)json(res,status,{error:status>=500?"Service temporairement indisponible.":error.message||'Une erreur est survenue.',code:error.code});else res.end();}
});
server.listen(PORT,HOST,()=>console.log(`Échappée belle écoute sur ${BASE_URL} (${PAYPAL_MODE} PayPal; stockage configuré).`));

process.on('SIGINT',()=>{db.close();server.close(()=>process.exit(0));});
process.on('SIGTERM',()=>{db.close();server.close(()=>process.exit(0));});
