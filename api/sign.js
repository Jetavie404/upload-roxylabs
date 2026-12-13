import { v2 as cloudinary } from 'cloudinary';
cloudinary.config({ cloud_name: process.env.CLOUDINARY_CLOUD_NAME, api_key: process.env.CLOUDINARY_API_KEY, api_secret: process.env.CLOUDINARY_API_SECRET });

const RETENTION = { '1h':3600, '6h':21600, '24h':86400, '7d':604800, '30d':2592000, permanent:null };
const attempts = globalThis.__roxylabsUploadAttempts ||= new Map();
const WINDOW_MS=60000, MAX_REQUESTS=8;
function reply(res,status,data){res.setHeader('Cache-Control','no-store');return res.status(status).json(data);}

export default async function handler(req,res){
  if(req.method!=='POST'){res.setHeader('Allow','POST');return reply(res,405,{error:'Method not allowed'});}
  const origin=req.headers.origin,host=req.headers.host;
  if(origin){try{const u=new URL(origin);if(u.host!==host)return reply(res,403,{error:'Origin tidak diizinkan'});}catch{return reply(res,403,{error:'Origin tidak valid'});}}
  if(!process.env.TURNSTILE_SECRET_KEY||!process.env.TURNSTILE_SITE_KEY)return reply(res,503,{error:'Proteksi anti-bot belum dikonfigurasi.'});
  if(!process.env.CLOUDINARY_API_SECRET||!process.env.CLOUDINARY_CLOUD_NAME||!process.env.CLOUDINARY_API_KEY)return reply(res,503,{error:'Konfigurasi Cloudinary belum lengkap'});
  const ip=String(req.headers['x-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0].trim(),now=Date.now(),prev=attempts.get(ip);
  if(prev&&now-prev.startedAt<WINDOW_MS&&prev.count>=MAX_REQUESTS){res.setHeader('Retry-After',String(Math.ceil((WINDOW_MS-(now-prev.startedAt))/1000)));return reply(res,429,{error:'Terlalu banyak permintaan. Coba lagi sebentar.'});}
  if(!prev||now-prev.startedAt>=WINDOW_MS)attempts.set(ip,{startedAt:now,count:1});else prev.count++;
  try{
    const token=String(req.body?.turnstileToken||'');if(!token||token.length>2048)return reply(res,400,{error:'Verifikasi anti-bot diperlukan.'});
    const body=new URLSearchParams({secret:process.env.TURNSTILE_SECRET_KEY,response:token,remoteip:ip});
    const vr=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body,signal:AbortSignal.timeout(8000)});
    if(!vr.ok)return reply(res,502,{error:'Layanan verifikasi sedang bermasalah.'});
    const check=await vr.json();if(!check.success||(check.hostname&&check.hostname!==new URL(origin||'https://'+host).hostname))return reply(res,403,{error:'Verifikasi anti-bot gagal. Silakan coba lagi.'});
    const requested=String(req.body?.retention||'permanent');if(!Object.prototype.hasOwnProperty.call(RETENTION,requested))return reply(res,400,{error:'Pilihan masa simpan tidak valid'});
    const timestamp=Math.floor(Date.now()/1000),folder='roxylabs',tags=['roxylabs',requested==='permanent'?'roxylabs_permanent':`roxylabs_exp_${requested}`];
    const context=requested==='permanent'?'retention=permanent':`retention=${requested}|expires_at=${timestamp+RETENTION[requested]}`;
    const params={timestamp,folder,tags:tags.join(','),context},signature=cloudinary.utils.api_sign_request(params,process.env.CLOUDINARY_API_SECRET);
    return reply(res,200,{signature,timestamp,folder,tags:tags.join(','),context,cloudName:process.env.CLOUDINARY_CLOUD_NAME,apiKey:process.env.CLOUDINARY_API_KEY,retention:requested});
  }catch(error){console.error('Upload signing error:',error);return reply(res,500,{error:'Gagal membuat otorisasi upload'});}
}