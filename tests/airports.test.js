import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildAirportIndex,searchAirports} from '../src/airports.js';
const data=JSON.parse(await readFile(new URL('../public/airport-directory.json',import.meta.url),'utf8'));
const index=buildAirportIndex(data);
test('worldwide directory includes unique valid airport codes and broad coverage',()=>{
 assert.ok(index.length>8000);assert.ok(Object.keys(data.countries).length>200);
 assert.equal(new Set(index.map(a=>a.code)).size,index.length);
 assert.ok(index.every(a=>/^[A-Z]{3}$/.test(a.code)));
});
test('airport autocomplete supports code, city, alternate city spellings, country and accents',()=>{
 assert.equal(searchAirports(index,'DEL')[0].code,'DEL');
 assert.ok(searchAirports(index,'Delhi').some(a=>a.code==='DEL'));
 assert.ok(searchAirports(index,'Vietnam').some(a=>a.code==='HAN'));
 assert.ok(searchAirports(index,'Vietnam').some(a=>a.code==='SGN'));
 assert.ok(searchAirports(index,'Vietnam').some(a=>a.code==='DAD'));
 assert.ok(searchAirports(index,'Saigon').some(a=>a.code==='SGN'));
 assert.ok(searchAirports(index,'Da Nang').some(a=>a.code==='DAD'));
 assert.ok(searchAirports(index,'Đà Nẵng').some(a=>a.code==='DAD'));
 assert.ok(searchAirports(index,'Bangkok').some(a=>a.code==='BKK'));
 assert.ok(searchAirports(index,'UAE').some(a=>a.code==='DXB'));
 assert.equal(searchAirports(index,'not a real city 123456').length,0);
});
