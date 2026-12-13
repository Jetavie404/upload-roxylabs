export default function handler(req,res){
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'Method not allowed'});}
  if(!process.env.TURNSTILE_SITE_KEY)return res.status(503).json({error:'Anti-bot belum dikonfigurasi'});
  return res.status(200).json({turnstileSiteKey:process.env.TURNSTILE_SITE_KEY});
}