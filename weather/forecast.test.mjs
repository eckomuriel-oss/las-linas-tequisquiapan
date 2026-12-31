import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {normalize,composePage,requestWeather,localToday} from './forecast.mjs';
const now=new Date('2026-12-30T19:30:00Z');
const mock=(lang='es')=>({location:{country:'Mexico',lat:20.52,lon:-99.89},current:{temp_c:24,last_updated_epoch:Math.floor(now.getTime()/1000)-1200,condition:{text:lang==='es'?'Soleado':'Sunny',code:1000}},forecast:{forecastday:['2026-12-30','2026-12-31','2027-01-01'].map(date=>({date,day:{mintemp_c:12,maxtemp_c:25,daily_chance_of_rain:5,condition:{text:lang==='es'?'Soleado':'Sunny',code:1000}}}))}});
test('validates three days, country and timestamp',()=>{
  const valid=normalize(mock(),now);assert.equal(valid.days.length,3);assert.equal(valid.currentC,24);assert.equal(localToday(now),'2026-12-30');
  assert.throws(()=>normalize({error:{message:'Invalid API key'}},now));
  const old=mock();old.current.last_updated_epoch-=5*3600;assert.throws(()=>normalize(old,now));
  const wrong=mock();wrong.location.country='Canada';assert.throws(()=>normalize(wrong,now));
  const incomplete=mock();incomplete.forecast.forecastday.pop();assert.throws(()=>normalize(incomplete,now));
});
test('fetches two language variants without serializing the secret',async()=>{
  const calls=[];
  const result=await requestWeather('FAKE_ONLY_TEST',async url=>{calls.push(url);return {ok:true,json:async()=>mock(url.searchParams.get('lang'))};},now);
  assert.equal(calls.length,2);assert.equal(result.es.condition,'Soleado');assert.equal(result.en.condition,'Sunny');assert(!JSON.stringify(result).includes('FAKE_ONLY_TEST'));
  await assert.rejects(()=>requestWeather('',async()=>{throw Error()},now));
  await assert.rejects(()=>requestWeather('SECRET',async()=>({ok:false,status:401}),now),err=>!err.message.includes('SECRET'));
});
test('preserves original site and inserts approved module with relative paths',async()=>{
  const page=await readFile(new URL('../index.html',import.meta.url),'utf8');
  const block=await readFile(new URL('./weather.html',import.meta.url),'utf8');
  const merged=composePage(page,block);
  assert(merged.includes('id="clima"'));assert(merged.indexOf('id="clima"')<merged.indexOf('id="galeria"'));assert(merged.includes('525522847313'));assert(merged.includes('528126410651'));
  assert(merged.includes('./weather.css'));assert(merged.includes('./weather.js'));assert(!merged.includes('weather-config'));
  const original=merged.replace('<link rel="stylesheet" href="./weather.css">','').replace(block+'\n      ','').replace('<script type="module" src="./weather.js"></script>','');
  assert.equal(original,page);
});
