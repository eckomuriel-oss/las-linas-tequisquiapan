const $=id=>document.getElementById(id);
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
const strings={
  es:{eyebrow:'Planea tu escapada',title:'El clima en Tequisquiapan.',intro:'Elige el mejor momento para disfrutar la alberca, el jardín y los rincones de Tequis.',loading:'Cargando…',live:'Pronóstico local',unavailable:'No disponible',today:'Hoy',tomorrow:'Mañana',tipTitle:'Ideas para tu estancia',rain:'☂ Lluvia',noData:'Por ahora no pudimos consultar el clima. Puedes seguir planeando tu visita.',rainTip:'Si llueve, una sobremesa tranquila o una visita a los espacios cubiertos del pueblo puede ser una buena opción.',sunTip:'Si se confirma este pronóstico, disfruta el jardín y la alberca; lleva protección solar y agua.',mildTip:'Una caminata por el centro o una tarde tranquila en el jardín: lleva una capa ligera.',source:'WeatherAPI.com · actualizado',forecast:'Pronóstico de tres días'},
  en:{eyebrow:'Plan your getaway',title:'Weather in Tequisquiapan.',intro:'Find the best moment to enjoy the pool, garden and charming corners of Tequis.',loading:'Loading…',live:'Local forecast',unavailable:'Unavailable',today:'Today',tomorrow:'Tomorrow',tipTitle:'Ideas for your stay',rain:'☂ Rain',noData:'Weather is temporarily unavailable. You can still plan your visit.',rainTip:'If it rains, enjoy a leisurely meal or explore the town’s covered attractions.',sunTip:'If this forecast holds, enjoy the garden and pool; bring sunscreen and water.',mildTip:'Explore the town centre or relax in the garden; pack a light layer.',source:'WeatherAPI.com · updated',forecast:'Three-day forecast'}
};
let lang='es',t=strings.es,data=null,selected=0,requestId=0;
const TZ='America/Mexico_City';
const symbol=(code)=>code===1000?'☀️':code===1003?'🌤️':code===1006||code===1009?'☁️':[1030,1135,1147].includes(code)?'🌫️':[1087,1273,1276,1279,1282].includes(code)?'⛈️':code>=1063?'🌦️':'🌥️';
const formatDay=date=>new Intl.DateTimeFormat(lang==='es'?'es-MX':'en-US',{weekday:'short',day:'numeric',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));
const localDate=(offset=0)=>{const today=new Intl.DateTimeFormat('en-CA',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());const d=new Date(today+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10)};
const observedAt=(iso)=>new Intl.DateTimeFormat(lang==='es'?'es-MX':'en-US',{timeZone:TZ,month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(iso));
const dayLabel=d=>d.date===localDate(0)?t.today:d.date===localDate(1)?t.tomorrow:formatDay(d.date);
function selectDay(index){
  selected=index;
  for(const [i,b] of [...$('weather-days').children].entries())b.setAttribute('aria-pressed',String(i===index));
  const d=data.days[index];if(!d)return;
  $('weather-tip').textContent=d.rainChancePct>=50||[1087,1273,1276,1279,1282].includes(d.code)?t.rainTip:d.maxC>=23?t.sunTip:t.mildTip;
}
function render(){
  $('weather-current').replaceChildren();$('weather-days').replaceChildren();
  $('weather-days').setAttribute('aria-label',t.forecast);$('weather-tip').textContent='';
  const note=document.querySelector('.ll-weather-note'),meta=document.querySelector('.ll-weather-meta');
  if(!data||data.mode!=='live'||!data.days.length){
    note.style.display='none';meta.style.display='none';$('weather-state').textContent=t.unavailable;
    $('weather-current').append(el('p','ll-weather-empty',t.noData));$('weather-source').textContent='';return;
  }
  note.style.display='';meta.style.display='';$('weather-state').textContent=t.live;
  const icon=el('span','ll-weather-symbol',symbol(data.code));icon.setAttribute('aria-hidden','true');
  const summary=el('div');summary.append(el('span','ll-weather-number',Math.round(data.currentC)+'°'),el('span','ll-weather-condition',data.condition));$('weather-current').append(icon,summary);
  data.days.forEach((d,i)=>{
    const b=el('button','ll-weather-day');b.type='button';b.setAttribute('aria-pressed','false');
    b.setAttribute('aria-label',formatDay(d.date)+', '+d.condition+', '+Math.round(d.minC)+'° / '+Math.round(d.maxC)+'°, '+t.rain+' '+d.rainChancePct+'%');
    const icon=el('span','ll-weather-day-icon',symbol(d.code));icon.setAttribute('aria-hidden','true');
    const range=el('span','ll-weather-range',Math.round(d.maxC)+'°  ');range.append(el('small',null,Math.round(d.minC)+'°'));
    b.append(el('span','ll-weather-day-name',dayLabel(d)),icon,range,el('span','ll-weather-rain',t.rain+' '+d.rainChancePct+'%'));
    b.addEventListener('click',()=>selectDay(i));$('weather-days').append(b);
  });
  const a=el('a',null,'WeatherAPI.com');a.href='https://www.weatherapi.com/';a.target='_blank';a.rel='noopener noreferrer';
  $('weather-source').replaceChildren(a,document.createTextNode(' · '+observedAt(data.observedAt)));
  selectDay(Math.min(selected,data.days.length-1));
}
function fresh(snapshot){
  const now=Date.now(),gen=Date.parse(snapshot?.generatedAt),body=snapshot?.[lang],observed=Date.parse(body?.observedAt);
  if(!Number.isFinite(gen)||gen>now+60000||now-gen>3*3600000||!Number.isFinite(observed)||observed>now+600000||now-observed>4*3600000||body?.mode!=='live'||!Number.isFinite(body.currentC)||!Array.isArray(body.days))return null;
  return {...body,days:body.days.filter(d=>d.date>=localDate(0))};
}
async function load(){
  const id=++requestId;lang=document.documentElement.lang.startsWith('en')?'en':'es';t=strings[lang];
  document.querySelectorAll('[data-weather-label]').forEach(n=>n.textContent=t[n.dataset.weatherLabel]||n.textContent);
  $('weather-current').replaceChildren();$('weather-days').replaceChildren();$('weather-tip').textContent='';$('weather-source').textContent='';$('weather-state').textContent=t.loading;
  try{const r=await fetch('./weather-data.json',{cache:'no-cache',signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error();const snapshot=await r.json();if(id!==requestId)return;data=fresh(snapshot);render();}
  catch{if(id!==requestId)return;data=null;render();}
}
new MutationObserver(load).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
load();
