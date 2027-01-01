/* Pruebas de historial, empaque, feriados, limpieza y contraseña. Sin red. */
var SRC = readFile('js/preciospro-plus.js');
var pass = 0, fail = 0;
function ok(cond, msg){ if(cond){ pass++; print('  ok   - '+msg); } else { fail++; print('  FAIL - '+msg); } }

var store = {};
var windowObj = {
  crypto: { getRandomValues: function(a){ for(var i=0;i<a.length;i++) a[i]=i+3; return a; } },
  _ppTest: null
};
var localStorage = {
  getItem: function(k){ return (k in store)?store[k]:null; },
  setItem: function(k,v){ store[k]=String(v); },
  removeItem: function(k){ delete store[k]; }
};
var documentObj = {
  readyState: 'complete',
  getElementById: function(){ return { value:'', onclick:null, textContent:'' }; },
  createElement: function(){ return { style:{}, appendChild:function(){}, querySelector:function(){return {onclick:null}; }, querySelectorAll:function(){ return []; } }; },
  body: { appendChild: function(){} },
  addEventListener: function(){}
};

var sandbox = {
  window: windowObj,
  document: documentObj,
  localStorage: localStorage,
  sessionStorage: localStorage,
  currentLang: 'es',
  data: [
    {id:'ITM143', d:'STRAWS BLK JUMBO CLEAR', lc:26.33, aa:null, lm:null, bm:null, inactive:false, updatedAt:'2026-01-01'},
    {id:'ITM146', d:'STRAWS BLK JUMBO CLEAR', lc:62.15, aa:null, lm:null, bm:null, inactive:false, updatedAt:'2026-12-01'},
    {id:'ITM167', d:'CENTER PULL TOWEL WHITE 6/600', lc:null, aa:null, lm:null, bm:30.50, inactive:false},
    {id:'CUSTOM_1797887446182', d:'CENTER PULL TOWEL WHITE 6/600', lc:null, aa:null, lm:null, bm:30.50, inactive:false},
    {id:'OLD1', d:'PRODUCTO VIEJO', lc:1, inactive:true}
  ],
  loadPack: function(){ return { ITM014:{q:60,u:'pza'}, ITM001:{q:1,u:'lb'} }; },
  dispName: function(s){ return String(s||'').replace(/^\d+\.\s*/, ''); },
  coKeys: function(){ return ['lc','aa','lm','bm']; },
  showToast: function(){},
  console: console
};
sandbox.window.localStorage = localStorage;
sandbox.global = sandbox;

/* alias hacia inactivo */
store.precios_alias_v1 = JSON.stringify({ 'popote viejo': 'OLD1' });

var fn = new Function('window','document','localStorage','sessionStorage','currentLang','data','loadPack','dispName','coKeys','showToast', SRC + '\nreturn window._ppTest;');
var api = fn(windowObj, documentObj, localStorage, localStorage, 'es', sandbox.data, sandbox.loadPack, sandbox.dispName, sandbox.coKeys, sandbox.showToast);

print('\n# plus');
ok(api.sha256('abc')==='ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', 'sha256 conocido');
windowObj._ppSetPassword('clave-segura');
ok(windowObj._ppVerifyPwSync('clave-segura')===true, 'acepta la contraseña guardada');
ok(windowObj._ppVerifyPwSync('otra')===false, 'rechaza otra contraseña');
ok(!store.precios_pw_v1, 'no deja la contraseña en texto');
ok(JSON.parse(store.precios_pw_hash_v1).hash.length===64, 'guarda hash');

var towel = sandbox.data[2];
var pk = api.packOf(towel, 'bm');
ok(pk && pk.q===3600, 'lee empaque 6/600 del nombre');
ok(Math.abs(api.unitPrice({id:'ITM014', d:'AVOCADO X 60 CT'}, 'aa', 57) - 57/60)<1e-9, 'precio unitario con empaque guardado');

ok(api.isClosed('2026-12-25')==='feriado', 'Navidad cuenta como feriado');
ok(api.isClosed('2026-12-24')==='', 'un día normal no es cierre');

var rep = windowObj.buildHygieneReport();
ok(rep.dups.length>=2, 'detecta popotes y toallas duplicados');
ok(rep.badAlias.length===1, 'detecta alias hacia producto inactivo');
ok(rep.stale.length>=1, 'marca precios viejos');

print('\nRESULTADO PLUS: '+pass+' ok, '+fail+' fallas');
if(fail) throw new Error('PLUS TESTS FALLARON');

/* ronda 2 */
var R2 = readFile('js/preciospro-ronda2.js');
var w2 = { crypto: windowObj.crypto };
var store2 = {};
var ls2 = { getItem:function(k){ return (k in store2)?store2[k]:null; }, setItem:function(k,v){ store2[k]=String(v); }, removeItem:function(k){ delete store2[k]; } };
var doc2 = { readyState:'complete', getElementById:function(){ return { value:'', onclick:null }; }, createElement:function(){ return { style:{}, appendChild:function(){} }; }, body:{ appendChild:function(){} }, addEventListener:function(){} };
var fn2 = new Function('window','document','localStorage','sessionStorage','currentLang','data','coKeys','coDays','dispName','getLocation','showToast','loadCompanies','loadDeliveryDays','saveDeliveryDays','DELIVERY_DAYS', R2 + '\nreturn window._ppR2;');
var days = {lc:[], aa:[], lm:[], bm:[]};
var api2 = fn2(w2, doc2, ls2, ls2, 'es', [], function(){ return ['lc','aa','lm','bm']; }, function(k){ return days[k]||[]; }, function(s){ return s; }, function(){ return '5. Sugar Hill'; }, function(){}, function(){}, function(){}, function(){ store2.precios_deliverydays_v1=JSON.stringify(days); }, days);
print('\n# ronda2');
ok(api2.parsePackFromName('FRENCH FRIES STRAIGHT 3/8THS')==null, '3/8THS no se lee como empaque 24');
ok(api2.parsePackFromName('TOWEL 12/4,000') && api2.parsePackFromName('TOWEL 12/4,000').q===48000, '12/4,000 cuenta 48000, no 48');
ok(api2.parsePackFromName('FOIL SHEETS 9x10 3/4" 6/500 CT').q===3000, 'foil usa 6/500 CT y no 3/4');
ok(api2.parsePackFromName('STEAM TABLE PAN 1/3 - DEEP - 100CT')==null || api2.parsePackFromName('STEAM TABLE PAN 1/3 - DEEP - 100CT').q!==3, '1/3 de steam pan no es empaque 3');
ok(api2.parsePackFromName('CENTER PULL TOWEL WHITE 6/600').q===3600, '6/600 sigue dando 3600');
api2.seedDefaults();
var seeded=JSON.parse(store2.precios_vendor_rules_v1);
ok(seeded.mins.aa===500 && seeded.mins.lc===700 && seeded.mins.lm===750 && seeded.mins.bm===0, 'mínimos por defecto AA 500, LC 700, Legendary 750, Buckhead sin mínimo');
ok(days.lc.join(',')==='1,3,5,6', 'un arreglo vacío de La Cosecha se llena con lunes, miércoles, viernes y sábado');
ok(days.aa && days.aa.join(',')==='1,2,3,4,5,6', 'un arreglo vacío de All American se llena de lunes a sábado');
ok(days.bm.indexOf(6)<0 && days.aa.indexOf(0)<0, 'Buckhead no entrega sábado y nadie entrega domingo');
var pack=JSON.parse(store2.precios_pack_v1);
ok(pack.ITM012.byCo.aa.q===20 && pack.ITM012.byCo.lc.q===10, 'camarón AA 20 lb y los demás 10 lb');
ok(api2.vendorClosed('lm','2027-01-01')!=='', 'Legendary cerrado el 1 de enero');
try{ delete store2.precios_ronda2_seed_v1; }catch(e){}
store2.precios_vendor_rules_v1=JSON.stringify({v:1, mins:{aa:400}, fixed:[{match:'CUSTOM RULE', co:'lc'}]});
store2.precios_deliverydays_v1=JSON.stringify({lc:[2]});
days.lc=[2];
api2.seedDefaults();
var migrated=JSON.parse(store2.precios_vendor_rules_v1);
ok(migrated.mins.aa===400, 'no pisa un mínimo que ya existía');
ok(migrated.fixed.some(function(f){ return f.match==='CUSTOM RULE'; }), 'conserva una regla fija que ya existía');
ok(days.lc.join(',')==='2', 'no pisa un día de entrega ya guardado');
ok(api2.ruleFor({d:'TOMATILLO FRSCO'}, '11. Lawrenceville')==null, 'tomatillo fresco no va por la regla de pelado');
ok(api2.ruleFor({d:'TOMATILLO PELADO'}, '1. Midtown') && api2.ruleFor({d:'TOMATILLO PELADO'}, '1. Midtown').co==='greenside', 'tomatillo pelado sí va a Greenside');
var flank=api2.ruleFor({d:'BEEF FLANK STEAK CH'}, '5. Sugar Hill');
ok(flank && flank.only && flank.co==='lc', 'flank de Sugar Hill es solo La Cosecha');
store2.precios_orders_ledger_v1=JSON.stringify([
  {id:'a', productId:'ITM003', status:'pedido'},
  {id:'b', productId:'ITM003', status:'conflicto'},
  {id:'c', productId:'ITM003', status:'cancelado', deleted:true}
]);
var live=api2.liveLedger();
ok(live.length===1 && live[0].id==='a', 'pedidos y entregas ignoran conflicto y cancelado');
var kept=api2.keepOnlyFlags([{match:'FLANK', store:'Sugar Hill', only:true}], [{match:'FLANK', co:'lc', store:'Sugar Hill'}]);
ok(kept[0].only===true, 'al guardar reglas se conserva only de flank Sugar Hill');
var before=JSON.parse(store2.precios_vendor_rules_v1);
before.fixed=(before.fixed||[]).filter(function(f){ return f.match!=='GUAJILLO'; });
before.closuresByCo=before.closuresByCo||{};
before.closuresByCo.lm=[];
store2.precios_vendor_rules_v1=JSON.stringify(before);
api2.seedDefaults();
var after=JSON.parse(store2.precios_vendor_rules_v1);
ok(!after.fixed.some(function(f){ return f.match==='GUAJILLO'; }), 'una regla borrada no vuelve al cargar otra vez');
ok(!(after.closuresByCo.lm||[]).length, 'un cierre borrado no vuelve al cargar otra vez');
print('\nRESULTADO R2: '+pass+' ok, '+fail+' fallas');
if(fail) throw new Error('R2 TESTS FALLARON');
