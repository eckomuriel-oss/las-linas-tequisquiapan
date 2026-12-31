import { readFile, mkdir, writeFile, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIMIT = 3;
const LOCATION = '20.52,-99.89';
const LOCAL_TZ = 'America/Mexico_City';
const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value+'T12:00:00Z'));
const finite = (n,min,max) => Number.isFinite(n) && n>=min && n<=max;
const label = value => typeof value==='string' && value.length>0 && value.length<=120;
const niceCode = value => Number.isInteger(value) ? value : null;
export const localToday = (clock = new Date()) => new Intl.DateTimeFormat('en-CA',{timeZone:LOCAL_TZ,year:'numeric',month:'2-digit',day:'2-digit'}).format(clock);

export function normalize(body, now=new Date()) {
  const p=body?.location,c=body?.current, f=body?.forecast?.forecastday;
  if(p?.country!=='Mexico'||!finite(p.lat,20.25,20.8)||!finite(p.lon,-100.2,-99.6)||!finite(c?.temp_c,-40,55)||!label(c?.condition?.text)||!finite(c?.last_updated_epoch,0,now.getTime()/1000+600)||!Array.isArray(f)||!f.length) throw new Error('Respuesta de clima no válida');
  if(now.getTime()-c.last_updated_epoch*1000>4*60*60*1000)throw new Error('Observación de clima antigua');
  const days=f.slice(0,LIMIT).map(({date,day})=>{
    if(!validDate(date)||!finite(day?.mintemp_c,-40,55)||!finite(day?.maxtemp_c,day?.mintemp_c,55)||!finite(day?.daily_chance_of_rain,0,100)||!label(day?.condition?.text)) throw new Error('Pronóstico no válido');
    return {date,minC:day.mintemp_c,maxC:day.maxtemp_c,rainChancePct:day.daily_chance_of_rain,condition:day.condition.text,code:niceCode(day.condition.code)};
  }).filter(d=>d.date>=localToday(now));
  if(days.length!==LIMIT||days[0].date!==localToday(now)||new Set(days.map(d=>d.date)).size!==LIMIT||days.some((d,i)=>i>0&&d.date<=days[i-1].date))throw new Error('Pronóstico de tres días incompleto');
  return {mode:'live',source:'WeatherAPI.com',locality:'Tequisquiapan',currentC:c.temp_c,condition:c.condition.text,code:niceCode(c.condition.code),observedAt:new Date(c.last_updated_epoch*1000).toISOString(),days};
}

export async function requestWeather(key, fetcher=fetch, now=new Date()){
  if(typeof key!=='string'||!key.trim())throw new Error('Falta configurar WEATHERAPI_LAS_LINAS_KEY');
  async function get(lang){
    const url=new URL('https://api.weatherapi.com/v1/forecast.json');
    url.search=new URLSearchParams({q:LOCATION,key:key.trim(),days:'3',lang,aqi:'no',alerts:'no'});
    let response;
    try{response=await fetcher(url,{signal:AbortSignal.timeout(15_000),redirect:'error'});}catch{throw new Error('No se pudo contactar WeatherAPI');}
    if(!response.ok)throw new Error('WeatherAPI rechazó la consulta (HTTP '+response.status+')');
    let body;try{body=await response.json();}catch{throw new Error('WeatherAPI no devolvió JSON');}
    return normalize(body,now);
  }
  const es=await get('es'),en=await get('en');
  return {generatedAt:now.toISOString(),es,en};
}

export function composePage(page,block){
  const marker='<section class="gallery-section"';
  if(!page.includes(marker)||!page.includes('</head>')||!page.includes('</body>')||page.includes('id="clima"')) throw new Error('No se encontró el punto de integración esperado');
  return page.replace('</head>','<link rel="stylesheet" href="./weather.css"></head>')
    .replace(marker,block+'\n      '+marker)
    .replace('</body>','<script type="module" src="./weather.js"></script></body>');
}

export async function build(data, dest=path.join(ROOT,'dist')){
  if(!data?.es||!data?.en||data.es.mode!=='live'||data.en.mode!=='live')throw new Error('No se permitirá publicar datos de prueba');
  const [page,block]=await Promise.all([readFile(path.join(ROOT,'index.html'),'utf8'),readFile(path.join(ROOT,'weather','weather.html'),'utf8')]);
  await mkdir(dest,{recursive:true});
  await Promise.all([
    writeFile(path.join(dest,'index.html'),composePage(page,block),'utf8'),
    writeFile(path.join(dest,'weather-data.json'),JSON.stringify(data),'utf8'),
    copyFile(path.join(ROOT,'weather','weather.js'),path.join(dest,'weather.js')),
    copyFile(path.join(ROOT,'weather','weather.css'),path.join(dest,'weather.css')),
    writeFile(path.join(dest,'.nojekyll'),'','utf8')
  ]);
}

if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{const data=await requestWeather(process.env.WEATHERAPI_LAS_LINAS_KEY);await build(data);console.log('Pronóstico válido; sitio preparado para publicación.');}
  catch(error){console.error(error.message);process.exitCode=1;}
}
