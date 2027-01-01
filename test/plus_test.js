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
