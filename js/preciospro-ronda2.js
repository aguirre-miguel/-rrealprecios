/* PreciosPro Atlanta v159 — configuración real, proveedor acordado, pedidos y entregas.
   Llaves nuevas dentro de app_state. No borra datos. */
(function(){
  'use strict';
  var RULES_KEY='precios_vendor_rules_v1';
  var LEDGER_KEY='precios_orders_ledger_v1';
  var OOS_KEY='precios_oos_v1';
  var CREDITS_KEY='precios_credits_v1';
  var PACK_KEY='precios_pack_v1';
  var SEED_VER_KEY='precios_ronda2_seed_v1';

  function es(){ try{ return currentLang!=='en'; }catch(e){ return true; } }
  function toast(m){ try{ showToast(m); }catch(e){} }
  function jget(k,d){ try{ var v=JSON.parse(localStorage.getItem(k)||'null'); return v==null?d:v; }catch(e){ return d; } }
  function jset(k,v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function money(v){ return '$'+(Number(v)||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}); }
  function coName(k){ try{ return (typeof CO_NAMES!=='undefined' && CO_NAMES[k]) || k; }catch(e){ return k; } }
  function keys(){ try{ return coKeys(); }catch(e){ return ['lc','aa','lm','bm']; } }
  function ymd(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
  function deliveryDate(){
    var el=document.getElementById('orderDeliveryDate');
    if(el&&el.value) return el.value;
    var d=new Date(); d.setDate(d.getDate()+1); return ymd(d);
  }
  function storeName(){ try{ return getLocation()||''; }catch(e){ return ''; } }

  function vendorKey(kind){
    var want=String(kind||'').toLowerCase();
    var map={lc:'lc', aa:'aa', lm:'lm', legendary:'lm', bm:'bm', buckhead:'bm'};
    if(map[want]) return map[want];
    var found='';
    keys().forEach(function(k){
      var n=String(coName(k)||'').toLowerCase();
      if(want==='greenside' && n.indexOf('greenside')>=0) found=k;
      if(want==='molino' && n.indexOf('molino')>=0) found=k;
      if(want==='legendary' && (n.indexOf('legend')>=0 || n.indexOf('leg.')>=0)) found=k;
    });
    return found;
  }

  /* Empaque: no leer fracciones de corte (3/8THS, 3/4", 1/3) ni cortar 12/4,000 en 12/4. */
  function parsePackFromName(name){
    var s=String(name||'').replace(/,/g,'');
    var m=s.match(/(\d+)\s*\/\s*(\d+(?:\.\d+)?)\s*CT\b/i);
    if(m) return {q:parseFloat(m[1])*parseFloat(m[2]), u:'ct'};
    m=s.match(/(\d+)\s*\/\s*(\d+(?:\.\d+)?)\s*(LB|LBS|OZ|GL|#)\b/i);
    if(m) return {q:parseFloat(m[1])*parseFloat(m[2]), u:m[3].toLowerCase()==='lbs'?'lb':m[3].toLowerCase()};
    m=s.match(/(\d+)\s*\/\s*(\d+)\b/);
    if(m && parseFloat(m[2])>=10) return {q:parseFloat(m[1])*parseFloat(m[2]), u:'pza'};
    m=s.match(/\bX\s*(\d+(?:\.\d+)?)\s*CT\b/i);
    if(m) return {q:parseFloat(m[1]), u:'ct'};
    m=s.match(/\b(\d+(?:\.\d+)?)\s*LB\b/i);
    if(m) return {q:parseFloat(m[1]), u:'lb'};
    return null;
  }

  function defaultRules(){
    var gs=vendorKey('greenside')||'greenside';
    return {
      v:2,
      mins:{aa:500, lm:750, lc:700, bm:0},
      minsByName:{greenside:500},
      cutoffs:{
        lc:{label:'5 PM (viernes 1 PM)', byDay:{5:'13:00'}, def:'17:00', confirm:true},
        greenside:{label:'6 PM', def:'18:00', confirm:true},
        lm:{label:'6 PM (viernes 12 PM)', byDay:{5:'12:00'}, def:'18:00', confirm:true},
        aa:{label:'6 PM (viernes 12 PM)', byDay:{5:'12:00'}, def:'18:00', confirm:true},
        bm:{label:'domingo 3 PM / lunes a viernes 5 PM', byDay:{0:'15:00'}, def:'17:00', confirm:true},
        molino:{label:'4 PM', def:'16:00', confirm:true}
      },
      fixed:[
        {match:'TOMATO ROMA', co:'aa', fallback:'greenside'},
        {match:'GUAJILLO', co:'greenside'},
        {match:'CUP HOLDER', co:'lm'},
        {match:'CENTER PULL TOWEL WHITE', co:'lm'},
        {match:'KETCHUP PACKET', co:'greenside'},
        {match:'DAWN', co:'greenside'},
        {match:'HERSHEY', co:'aa'},
        {match:'JAMAICA', co:'aa'},
        {match:'HIBISCUS', co:'aa'},
        {match:'TENDER', co:'lm'},
        {match:'LIME FRESH', co:'greenside'},
        {match:'FLANK', co:'lc', store:'Sugar Hill', only:true},
        {match:'COFFEE', co:'greenside'},
        {match:'CLOROX', co:'greenside'},
        {match:'ABUELITA', co:'lc'},
        {match:'VANILLA', co:'lc'},
        {match:'VAINILLA', co:'lc'},
        {match:'TOMATILLO PELADO', co:'greenside'},
        {match:'PEELED TOMATILLO', co:'greenside'},
        {match:'TOMATILLO PEELED', co:'greenside'}
      ],
      subs:[{match:'MEXICAN COCA COLA', toId:'ITM189', toName:'COCA COLA PLASTIC 24/20 OZ', lcid:'101899', co:'lc'}],
      closuresByCo:{
        lm:['2027-01-01','2027-01-02'],
        lc:['2027-01-01'],
        aa:['2027-01-01'],
        bm:['2027-01-01']
      },
      openOnly:{'2027-01-01':['greenside']},
      noSaturdayOrders:['bm'],
      _gs:gs
    };
  }

  function migrateRules(existing){
    var d=defaultRules();
    if(!existing || typeof existing!=='object') return d;
    var out=Object.assign({}, d, existing);
    out.mins=Object.assign({}, d.mins, existing.mins||{});
    var fixed=Array.isArray(existing.fixed)?existing.fixed.slice():[];
    d.fixed.forEach(function(rule){
      var has=fixed.some(function(f){ return String(f.match||'').toUpperCase()===String(rule.match).toUpperCase() && String(f.store||'')===String(rule.store||''); });
      if(!has) fixed.push(rule);
    });
    out.fixed=fixed;
    out.cutoffs=Object.assign({}, d.cutoffs, existing.cutoffs||{});
    out.closuresByCo=Object.assign({}, d.closuresByCo);
    Object.keys(existing.closuresByCo||{}).forEach(function(co){
      var prev=Array.isArray(existing.closuresByCo[co])?existing.closuresByCo[co]:[];
      var base=Array.isArray(out.closuresByCo[co])?out.closuresByCo[co]:[];
      var seen={}; out.closuresByCo[co]=prev.concat(base).filter(function(x){ if(seen[x]) return false; seen[x]=1; return true; });
    });
    if(!out.openOnly) out.openOnly=d.openOnly;
    if(!Array.isArray(out.subs) || !out.subs.length) out.subs=d.subs;
    out.v=2;
    return out;
  }
  function rules(){
    var r=jget(RULES_KEY,null);
    if(!r||typeof r!=='object') r=defaultRules();
    else if(r.v!==2) r=migrateRules(r);
    if(!r.mins) r.mins={};
    if(!Array.isArray(r.fixed)) r.fixed=[];
    return r;
  }
  function saveRules(r){ jset(RULES_KEY,r); }

  function resolveCo(token){
    if(!token) return '';
    if(keys().indexOf(token)>=0) return token;
    return vendorKey(token)||token;
  }

  function daysFor(kind){
    if(kind==='lc') return [1,3,5,6];
    if(kind==='bm') return [1,2,3,4,5];
    return [1,2,3,4,5,6];
  }

  function seedDefaults(){
    try{ if(localStorage.getItem(SEED_VER_KEY)==='2') return; }catch(e){}
    try{ if(typeof loadCompanies==='function') loadCompanies(); }catch(e){}
    var r=jget(RULES_KEY,null);
    r=migrateRules(r);
    r.fixed=(r.fixed||[]).filter(function(f){ return String(f.match||'').toUpperCase()!=='TOMATILLO'; });
    var gs=vendorKey('greenside');
    if(gs && (r.mins[gs]==null)) r.mins[gs]=500;
    saveRules(r);
    try{
      loadDeliveryDays();
      var changed=false;
      var pairs=[['lc','lc'],['aa','aa'],['lm','lm'],['bm','bm']];
      var gs=vendorKey('greenside'); if(gs) pairs.push([gs,'greenside']);
      var mo=vendorKey('molino'); if(mo) pairs.push([mo,'aa']);
      pairs.forEach(function(p){
        var cur=DELIVERY_DAYS[p[0]];
        if(!Array.isArray(cur) || !cur.length){ DELIVERY_DAYS[p[0]]=daysFor(p[1]==='greenside'?'aa':p[1]); changed=true; }
      });
      if(changed) saveDeliveryDays();
    }catch(e){}
    try{
      var pack=jget(PACK_KEY,{});
      function setPack(id, q, u, byCo){
        var cur=pack[id]||{};
        if(!(Number(cur.q)>0)){ cur.q=q; cur.u=u; }
        if(byCo){ cur.byCo=cur.byCo||{}; Object.keys(byCo).forEach(function(co){ if(!cur.byCo[co]) cur.byCo[co]=byCo[co]; }); }
        pack[id]=cur;
      }
      setPack('ITM119', 30, 'lb');
      setPack('ITM005', 10, 'lb');
      setPack('ITM149', 2400, 'ct', {lc:{q:2400,u:'ct'}});
      setPack('ITM012', 10, 'lb', {aa:{q:20,u:'lb'}, lc:{q:10,u:'lb'}, lm:{q:10,u:'lb'}, bm:{q:10,u:'lb'}});
      jset(PACK_KEY, pack);
    }catch(e){}
    try{ localStorage.setItem(SEED_VER_KEY,'2'); }catch(e){}
  }

  function packOf(item, co){
    try{
      var p=(jget(PACK_KEY,{})||{})[item.id];
      if(p&&p.byCo&&p.byCo[co]&&Number(p.byCo[co].q)>0) return {q:Number(p.byCo[co].q), u:p.byCo[co].u||p.u||'lb'};
      if(p&&Number(p.q)>0) return {q:Number(p.q), u:p.u||''};
    }catch(e){}
    return parsePackFromName(item.d);
  }
  function unitPrice(item, co, price){
    var pk=packOf(item, co);
    if(pk&&pk.q>0) return Number(price)/pk.q;
    return Number(price);
  }
  function caseSaving(item, agreedCo, agreedPrice, otherCo, otherPrice){
    var a=packOf(item, agreedCo), o=packOf(item, otherCo);
    if(a&&o&&a.q>0&&o.q>0){
      var agreedUnit=Number(agreedPrice)/a.q;
      var otherUnit=Number(otherPrice)/o.q;
      return (agreedUnit-otherUnit)*a.q;
    }
    return Number(agreedPrice)-Number(otherPrice);
  }

  function vendorClosed(co, dateStr){
    var r=rules();
    var kind=co;
    if(vendorKey('greenside')===co) kind='greenside';
    var only=r.openOnly&&r.openOnly[dateStr];
    if(only && only.length){
      var ok=only.some(function(tok){ return resolveCo(tok)===co || tok===co; });
      if(!ok) return 'solo abre Greenside';
    }
    var globalClose=[]; try{ globalClose=JSON.parse(localStorage.getItem('precios_closures_v1')||'[]')||[]; }catch(e){}
    if(Array.isArray(globalClose) && globalClose.indexOf(dateStr)>=0) return 'cierre general';
    var list=(r.closuresByCo&& (r.closuresByCo[co]||r.closuresByCo[kind]))||[];
    if(list.indexOf(dateStr)>=0) return 'cerrado';
    var day=new Date(dateStr+'T12:00:00').getDay();
    if(day===0) return 'no entrega domingo';
    try{
      var ds=coDays(co);
      if(ds.length && ds.indexOf(day)<0) return 'no entrega ese día';
    }catch(e){}
    if((r.noSaturdayOrders||[]).indexOf(co)>=0 && day===6) return 'no toma pedidos para sábado';
    return '';
  }

  function oosList(){ var a=jget(OOS_KEY,[]); return Array.isArray(a)?a:[]; }
  function isOos(id, co, dateStr){
    return oosList().some(function(x){ return x && !x.deleted && (x.productId||x.id)===id && x.co===co && (!x.date || x.date===dateStr); });
  }

  function ruleFor(item, store){
    var name=String(item.d||'').toUpperCase();
    var list=rules().fixed||[];
    for(var i=0;i<list.length;i++){
      var r=list[i];
      if(!r||!r.match) continue;
      if(name.indexOf(String(r.match).toUpperCase())<0) continue;
      if(r.store && String(store||'').toUpperCase().indexOf(String(r.store).toUpperCase())<0) continue;
      return r;
    }
    return null;
  }

  function cutoffWarn(co, dateStr){
    var r=rules();
    var spec=null;
    if(r.cutoffs){
      if(co==='lc'||co==='aa'||co==='lm'||co==='bm') spec=r.cutoffs[co];
      else if(vendorKey('greenside')===co) spec=r.cutoffs.greenside;
      else if(vendorKey('molino')===co) spec=r.cutoffs.molino;
    }
    if(!spec) return '';
    var del=new Date(dateStr+'T12:00:00');
    var cutDay=new Date(del.getTime()-86400000);
    var hhmm=(spec.byDay&&spec.byDay[cutDay.getDay()])||spec.def;
    if(!hhmm) return '';
    var now=new Date();
    var cut=new Date(cutDay.getFullYear(), cutDay.getMonth(), cutDay.getDate(), parseInt(hhmm.split(':')[0],10), parseInt(hhmm.split(':')[1],10));
    if(now>cut) return coName(co)+': ya pasó el corte '+spec.label+' (por confirmar) para entrega '+dateStr;
    return '';
  }

  function stamp(row){
    row=row||{};
    if(!row.id) row.id='r'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
    row.updatedAt=new Date().toISOString();
    return row;
  }
  function ledger(){ var a=jget(LEDGER_KEY,[]); return Array.isArray(a)?a:[]; }
  function saveLedger(a){ jset(LEDGER_KEY,a); }
  function liveLedger(){ return ledger().filter(function(x){ return x && !x.deleted && x.status!=='cancelado' && x.status!=='conflicto'; }); }
  var analysisByStore={};
  function rememberAnalysis(store, snap){
    analysisByStore[store]=snap;
    try{ var all=jget('precios_analysis_by_store_v1',{}); all[store]=snap; jset('precios_analysis_by_store_v1', all); }catch(e){}
  }
  function analysisFor(store){
    if(analysisByStore[store]) return analysisByStore[store];
    try{ var all=jget('precios_analysis_by_store_v1',{}); return all[store]||null; }catch(e){ return null; }
  }

  window.analyzeOrder=function(){
    if(!orderItems.length) return;
    if(!getLocation()){ toast('⚠️ Selecciona la locación primero'); return; }
    var deliv=deliveryDate();
    var store=storeName();
    var byCompany={}; keys().forEach(function(k){ byCompany[k]=[]; });
    var flags=[], missing=[], assigned=[];
    var noPrice=[];
    orderItems.filter(function(i){ return i.notFound; }).forEach(function(i){
      i._why='notfound'; i._type='notfound';
      missing.push({item:i, why:'no encontrado'});
      noPrice.push(i);
    });
    var valid=orderItems.filter(function(i){ return !i.notFound; });
    valid.forEach(function(item){
      var sub=null;
      var nm=String(item.d||'').toUpperCase();
      if(nm.indexOf('MEXICAN COCA')>=0 || nm.indexOf('MEXICANA COCA')>=0){
        var repl=(data||[]).find(function(p){ return p && (p.id==='ITM189' || String(p.lcid||'')==='101899'); });
        if(repl){ sub={from:item.d, to:repl.d, lcid:'101899'}; item=Object.assign({}, repl, {qty:item.qty, _sub:sub}); }
      }
      if(coVals(item).every(function(v){ return v===null; })){ item._why='noprice'; item._type='noprice'; noPrice.push(item); missing.push({item:item, why:'sin precio'}); return; }
      var rule=ruleFor(item, store);
      var chosen='', price=null, reason='';
      var candidates=keys().filter(function(co){
        return item[co]!=null && !(window._isCoBlocked&&window._isCoBlocked(co)) && !vendorClosed(co, deliv) && !isOos(item.id, co, deliv);
      });
      if(rule){
        var primary=resolveCo(rule.co);
        var fallback=rule.only?'':resolveCo(rule.fallback);
        if(primary && candidates.indexOf(primary)>=0) chosen=primary;
        else if(fallback && candidates.indexOf(fallback)>=0){ chosen=fallback; reason='respaldo: el proveedor acordado no entrega o está agotado'; }
        else if(rule.only){
          missing.push({item:item, why:'Sugar Hill: el flank solo se pide a La Cosecha, y hoy no puede entregar'});
          flags.push({d:item.d, bestCo:'lc', flag:'regla dura: flank de Sugar Hill solo La Cosecha'});
          return;
        }
      }
      if(!chosen && !(rule && rule.only)){
        var best=null, bestU=Infinity;
        candidates.forEach(function(co){
          var u=unitPrice(item, co, item[co]);
          if(u<bestU){ bestU=u; best=co; }
        });
        chosen=best;
        if(rule && chosen) reason=reason||'sin proveedor acordado disponible';
      }
      if(!chosen){
        item._why='novendor'; item._type='novendor';
        noPrice.push(item);
        missing.push({item:item, why: rule? 'proveedor acordado no disponible ese día' : 'sin proveedor disponible'});
        return;
      }
      price=item[chosen];
      var flag='';
      candidates.forEach(function(co){
        if(co===chosen) return;
        var save=caseSaving(item, chosen, price, co, item[co]);
        if(save>=5) flag=(flag?flag+'; ':'')+coName(co)+' está '+money(save)+' más barato por caja';
      });
      var already=liveLedger().filter(function(x){ return x.store===store && x.date===deliv && x.productId===item.id; });
      if(already.length){
        var other=already.filter(function(x){ return x.co!==chosen; })[0];
        if(other) flag=(flag?flag+'; ':'')+'ya pedido a '+coName(other.co)+' para esta tienda y fecha';
        else flag=(flag?flag+'; ':'')+'ya hay un pedido de este producto; revisa el adicional';
      }
      var row=Object.assign({}, item, {bestCo:chosen, bestPrice:price, flag:flag, reason:reason, sub:item._sub||sub});
      byCompany[chosen].push(row);
      assigned.push(row);
      if(flag) flags.push(row);
    });

    var totals={}; keys().forEach(function(k){ totals[k]=0; });
    assigned.forEach(function(row){ totals[row.bestCo]+=Number(row.bestPrice)*Number(row.qty||0); });
    var mins=rules().mins||{};
    var proposals=[];
    keys().forEach(function(co){
      var min=Number(mins[co]||0);
      if(!(min>0) || !(totals[co]>0) || totals[co]>=min) return;
      var moves=[];
      assigned.forEach(function(row){
        if(row.bestCo===co) return;
        var hard=ruleFor(row, store);
        if(hard && hard.only) return;
        if(row[co]==null || vendorClosed(co, deliv) || isOos(row.id, co, deliv)) return;
        if(Number(row[co])<=Number(row.bestPrice)+0.001) moves.push(row);
      });
      proposals.push({co:co, min:min, total:totals[co], moves:moves});
    });

    var html='';
    keys().forEach(function(co){
      var why=vendorClosed(co, deliv);
      if(why && byCompany[co].length) html+='<div>⚠️ '+esc(coName(co))+': '+esc(why)+'</div>';
      var cw=cutoffWarn(co, deliv);
      if(cw && totals[co]>0) html+='<div>⚠️ '+esc(cw)+'</div>';
    });
    proposals.forEach(function(p){
      html+='<div style="margin-top:6px"><b>'+esc(coName(p.co))+'</b> va en '+money(p.total)+' y el mínimo es '+money(p.min)+'.';
      if(p.moves.length) html+=' Se pueden pasar, sin subir costo y solo si ese proveedor entrega el '+esc(deliv)+': '+p.moves.slice(0,6).map(function(m){ return esc(dispName(m.d)); }).join(', ');
      else html+=' No hay líneas de otro proveedor que entregue ese día sin subir el costo.';
      html+='</div>';
    });
    flags.forEach(function(row){
      html+='<div>⚑ '+esc(dispName(row.d))+': se queda con '+esc(coName(row.bestCo))+'. '+esc(row.flag)+(row.reason?(' · '+esc(row.reason)):'')+'</div>';
    });
    var box=document.getElementById('deliveryWarn');
    if(box){ box.innerHTML=html||'<div>Proveedor acordado. Solo se marca si otro está $5 o más más barato por caja.</div>'; box.style.display='block'; }

    var cards='';
    keys().forEach(function(co){
      if(!totals[co]) return;
      cards+='<div class="sc"><h3>'+esc(coName(co))+'</h3><div class="tot">'+money(totals[co])+'</div><div class="sub">'+(byCompany[co]||[]).length+' ítems</div></div>';
    });
    var grid=document.getElementById('summaryGrid'); if(grid) grid.innerHTML=cards;

    var det='';
    assigned.forEach(function(item){
      det+='<tr><td>'+esc(dispName(item.d))+(item.sub?('<div style="font-size:10px;color:#1d4ed8">Sustitución: '+esc(item.sub.from)+' → '+esc(item.sub.to)+' (LC '+esc(item.sub.lcid)+')</div>'):'')+(item.flag?' ⚑':'')+'</td><td class="num">'+item.qty+'</td>'+keys().map(function(co){
        var v=item[co];
        if(v==null) return '<td class="num">—</td>';
        var pk=packOf(item, co);
        var extra=pk?('<div style="font-size:10px;color:#64748b">'+money(v/pk.q)+' / '+esc(pk.u||'u')+'</div>'):'';
        return '<td class="num"><span class="'+(co===item.bestCo?'green':'')+'">'+money(v)+'</span>'+extra+'</td>';
      }).join('')+'<td><b>'+esc(coName(item.bestCo))+'</b>'+(item.reason?'<div style="font-size:10px">'+esc(item.reason)+'</div>':'')+'</td></tr>';
    });
    var head=document.getElementById('resultHeadRow');
    if(head) head.innerHTML='<th>Producto</th><th>Cant.</th>'+keys().map(function(k){ return '<th>'+esc(coName(k))+'</th>'; }).join('')+'<th>Proveedor acordado</th>';
    var tb=document.getElementById('resultTbody'); if(tb) tb.innerHTML=det;
    var nfs=document.getElementById('notFoundSection');
    if(nfs){
      if(missing.length){
        document.getElementById('notesContent').innerHTML=missing.map(function(m){ return '<div>□ '+esc(m.item.d)+' — '+esc(m.why)+'</div>'; }).join('');
        nfs.style.display='block';
      } else nfs.style.display='none';
    }
    lastAnalysis={totals:totals, byCompany:byCompany, assigned:assigned, missing:missing, noPrice:noPrice, deliveryDate:deliv, store:store};
    rememberAnalysis(store, {missing:missing, noPrice:noPrice, deliveryDate:deliv, store:store});
    var ar=document.getElementById('analysisResult');
    if(ar){ ar.style.display='block'; }
    ensureOrderButtons();
  };

  function ensureOrderButtons(){
    var host=document.getElementById('analysisResult');
    if(!host || document.getElementById('_r2OrderBtns')) return;
    var d=document.createElement('div');
    d.id='_r2OrderBtns';
    d.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin:10px 0';
    d.innerHTML='<button class="btn btn-green" onclick="recordCurrentOrder()">Guardar pedido de esta tienda</button>'
      +'<button class="btn btn-blue" onclick="showVendorConsolidation()">Pedido consolidado por proveedor</button>'
      +'<button class="btn btn-gray" onclick="openDeliveryList()">Lista de entrega</button>';
    host.insertBefore(d, host.firstChild);
  }

  window.recordCurrentOrder=function(){
    if(!lastAnalysis||!lastAnalysis.assigned){ toast('Primero analiza el pedido'); return; }
    var led=ledger();
    var added=0, skipped=0;
    lastAnalysis.assigned.forEach(function(row){
      var exists=led.some(function(x){ return !x.deleted && x.store===lastAnalysis.store && x.date===lastAnalysis.deliveryDate && x.productId===row.id && x.co===row.bestCo && x.status!=='cancelado' && x.status!=='conflicto'; });
      if(exists){ skipped++; return; }
      var clash=led.some(function(x){ return !x.deleted && x.store===lastAnalysis.store && x.date===lastAnalysis.deliveryDate && x.productId===row.id && x.co!==row.bestCo && x.status!=='cancelado'; });
      if(clash){ skipped++; return; }
      led.push(stamp({store:lastAnalysis.store, date:lastAnalysis.deliveryDate, productId:row.id, d:row.d, qty:row.qty, co:row.bestCo, price:row.bestPrice, status:'pedido', at:new Date().toISOString()}));
      added++;
    });
    saveLedger(led);
    toast('Pedido guardado: '+added+' líneas'+(skipped?(', '+skipped+' ya estaban'):''));
  };

  window.cancelLedgerLine=function(idx){
    var led=ledger();
    if(!led[idx]) return;
    led[idx].status='cancelado';
    led[idx].deleted=true;
    led[idx].updatedAt=new Date().toISOString();
    led[idx].cancelledAt=led[idx].updatedAt;
    saveLedger(led);
    window.openOrdersLedger();
  };

  window.showVendorConsolidation=function(){
    var deliv=(lastAnalysis&&lastAnalysis.deliveryDate)||deliveryDate();
    var led=liveLedger().filter(function(x){ return x.date===deliv; });
    var by={};
    led.forEach(function(x){ (by[x.co]=by[x.co]||[]).push(x); });
    var html='<b>Pedido consolidado · entrega '+esc(deliv)+'</b>';
    Object.keys(by).forEach(function(co){
      html+='<div style="margin-top:8px"><b>'+esc(coName(co))+'</b><ul>';
      by[co].forEach(function(x){ html+='<li>'+esc(x.store)+' · '+esc(dispName(x.d))+' ×'+esc(x.qty)+'</li>'; });
      html+='</ul></div>';
    });
    if(!led.length) html+='<div>No hay pedidos guardados para esa fecha.</div>';
    modal('Pedido por proveedor', html);
  };

  window.openOrdersLedger=function(){
    var led=ledger();
    var html=led.length?led.map(function(x,i){
      if(x.deleted) return '';
      return '<div style="font-size:12px;padding:4px 0;border-bottom:1px solid #eee">'+esc(x.date)+' · '+esc(x.store)+' · '+esc(coName(x.co))+' · '+esc(dispName(x.d))+' ×'+esc(x.qty)+' · '+esc(x.status)+(x.status!=='cancelado'?' <button onclick="cancelLedgerLine('+i+')">Cancelar</button>':'')+'</div>';
    }).join(''):'Todavía no hay pedidos guardados.';
    modal('Pedidos ya hechos', html);
  };

  window.openDeliveryList=function(){
    var store=storeName()||((lastAnalysis&&lastAnalysis.store)||'');
    var deliv=(lastAnalysis&&lastAnalysis.deliveryDate)||deliveryDate();
    var led=liveLedger().filter(function(x){ return x.date===deliv && (!store || x.store===store); });
    var short=store.replace(/^\d+\.\s*/,'')||'Tienda';
    var html='<b>'+esc(short)+': todo lo que llega '+esc(deliv)+' y con quién</b>';
    var by={};
    led.forEach(function(x){ (by[x.co]=by[x.co]||[]).push(x); });
    Object.keys(by).forEach(function(co){
      html+='<div style="margin-top:8px"><b>'+esc(coName(co))+'</b><ul>'+by[co].map(function(x){ return '<li>'+esc(dispName(x.d))+' ×'+esc(x.qty)+'</li>'; }).join('')+'</ul></div>';
    });
    var snap=analysisFor(store);
    var falta=(snap && snap.deliveryDate===deliv && snap.missing)||[];
    html+='<div style="margin-top:10px"><b>Lo que falta</b>';
    if(!falta.length && !led.length) html+='<div>No hay pedido guardado ni faltantes de este análisis.</div>';
    falta.forEach(function(m){ html+='<div>□ '+esc(dispName(m.item.d))+' — '+esc(m.why)+'</div>'; });
    html+='</div>';
    modal('Lista de entrega', html);
  };

  window.openOutOfStock=function(){
    var list=oosList();
    var opts=keys().map(function(k){ return '<option value="'+esc(k)+'">'+esc(coName(k))+'</option>'; }).join('');
    var html='<div style="font-size:12px">Producto (id), proveedor y fecha. Analizar Pedido no asigna ese producto a ese proveedor.</div>'
      +'<input id="_oosId" placeholder="ID producto, ej. ITM039" style="width:100%;margin:6px 0">'
      +'<select id="_oosCo" style="width:100%;margin-bottom:6px">'+opts+'</select>'
      +'<input id="_oosDate" type="date" style="width:100%;margin-bottom:6px">'
      +'<button class="btn btn-green" onclick="addOutOfStock()">Agregar agotado</button>'
      +'<div style="margin-top:8px">'+list.map(function(x,i){ return '<div style="font-size:12px">'+esc(x.id)+' · '+esc(coName(x.co))+' · '+esc(x.date||'sin fecha')+' <button onclick="removeOutOfStock('+i+')">Quitar</button></div>'; }).join('')+'</div>';
    modal('Agotado en proveedor', html);
  };
  window.addOutOfStock=function(){
    var id=(document.getElementById('_oosId').value||'').trim();
    var co=document.getElementById('_oosCo').value;
    var date=document.getElementById('_oosDate').value;
    if(!id||!co) return;
    var list=oosList(); list.push(stamp({productId:id, co:co, date:date||''})); jset(OOS_KEY, list);
    window.openOutOfStock();
  };
  window.removeOutOfStock=function(i){ var list=oosList(); if(list[i]){ list[i].deleted=true; list[i].updatedAt=new Date().toISOString(); } jset(OOS_KEY, list); window.openOutOfStock(); };

  window.openCredits=function(){
    var list=jget(CREDITS_KEY,[]);
    if(!Array.isArray(list)) list=[];
    var opts=keys().map(function(k){ return '<option value="'+esc(k)+'">'+esc(coName(k))+'</option>'; }).join('');
    var html='<input id="_crItem" placeholder="Producto cobrado y no entregado" style="width:100%;margin:6px 0">'
      +'<input id="_crAmt" type="number" step="0.01" placeholder="Monto" style="width:100%;margin-bottom:6px">'
      +'<select id="_crCo" style="width:100%;margin-bottom:6px">'+opts+'</select>'
      +'<button class="btn btn-green" onclick="addCredit()">Agregar crédito</button>'
      +list.map(function(x,i){ return '<div style="font-size:12px;margin-top:4px">'+esc(x.item)+' · '+money(x.amount)+' · '+esc(coName(x.co))+' · '+esc(x.status)+' <button onclick="setCreditStatus('+i+',\'pedido\')">Pedido</button> <button onclick="setCreditStatus('+i+',\'recibido\')">Recibido</button></div>'; }).join('');
    modal('Créditos', html);
  };
  window.addCredit=function(){
    var list=jget(CREDITS_KEY,[]); if(!Array.isArray(list)) list=[];
    list.push(stamp({item:(document.getElementById('_crItem').value||'').trim(), amount:parseFloat(document.getElementById('_crAmt').value)||0, co:document.getElementById('_crCo').value, status:'abierto', at:new Date().toISOString()}));
    jset(CREDITS_KEY, list); window.openCredits();
  };
  window.setCreditStatus=function(i, st){ var list=jget(CREDITS_KEY,[]); if(list[i]){ list[i].status=st; list[i].updatedAt=new Date().toISOString(); } jset(CREDITS_KEY, list); window.openCredits(); };

  window.openPackByVendor=function(){
    var pack=jget(PACK_KEY,{});
    var html='<div style="font-size:12px">ID de producto, proveedor y libras o piezas de ESA caja. No borra el empaque general.</div>'
      +'<input id="_pkId" placeholder="ITM012" style="width:100%;margin:6px 0">'
      +'<select id="_pkCo" style="width:100%">'+keys().map(function(k){ return '<option value="'+esc(k)+'">'+esc(coName(k))+'</option>'; }).join('')+'</select>'
      +'<input id="_pkQ" type="number" step="0.01" placeholder="cantidad" style="width:100%;margin:6px 0">'
      +'<input id="_pkU" placeholder="lb" value="lb" style="width:100%;margin-bottom:6px">'
      +'<button class="btn btn-green" onclick="savePackByVendor()">Guardar empaque</button>';
    Object.keys(pack).forEach(function(id){
      var by=pack[id]&&pack[id].byCo; if(!by) return;
      Object.keys(by).forEach(function(co){ html+='<div style="font-size:12px">'+esc(id)+' · '+esc(coName(co))+' · '+esc(by[co].q)+' '+esc(by[co].u||'')+'</div>'; });
    });
    modal('Empaque por proveedor', html);
  };
  window.savePackByVendor=function(){
    var id=(document.getElementById('_pkId').value||'').trim();
    var co=document.getElementById('_pkCo').value;
    var q=parseFloat(document.getElementById('_pkQ').value);
    var u=(document.getElementById('_pkU').value||'lb').trim();
    if(!id||!(q>0)) return;
    var pack=jget(PACK_KEY,{});
    pack[id]=pack[id]||{};
    pack[id].byCo=pack[id].byCo||{};
    pack[id].byCo[co]={q:q,u:u};
    jset(PACK_KEY, pack);
    window.openPackByVendor();
  };

  function modal(title, html){
    var ov=document.getElementById('_r2Ov'); if(ov) ov.remove();
    ov=document.createElement('div'); ov.id='_r2Ov';
    ov.style.cssText='position:fixed;inset:0;background:rgba(15,37,87,.55);z-index:100000;display:flex;align-items:center;justify-content:center;padding:14px';
    ov.innerHTML='<div style="background:#fff;border-radius:14px;max-width:640px;width:100%;max-height:86vh;overflow:auto;padding:16px"><div style="display:flex;justify-content:space-between"><b>'+title+'</b><button onclick="document.getElementById(\'_r2Ov\').remove()" style="border:none;background:none;font-size:18px">×</button></div><div style="margin-top:8px">'+html+'</div></div>';
    ov.onclick=function(e){ if(e.target===ov) ov.remove(); };
    document.body.appendChild(ov);
  }

  function keepOnlyFlags(prev, next){
    return next.map(function(rule){
      var old=(prev||[]).find(function(f){ return String(f.match||'').toUpperCase()===String(rule.match||'').toUpperCase() && String(f.store||'')===String(rule.store||''); });
      if(old && old.only) rule.only=true;
      if(String(rule.match||'').toUpperCase()==='FLANK' && String(rule.store||'').toUpperCase().indexOf('SUGAR HILL')>=0) rule.only=true;
      return rule;
    });
  }
  window.openVendorRules=function(){
    var r=rules();
    var minInputs=keys().map(function(co){
      return '<label style="display:flex;justify-content:space-between;gap:8px;margin:4px 0;font-size:12px">'+esc(coName(co))+' mínimo $<input data-min="'+co+'" type="number" min="0" step="1" value="'+(r.mins[co]||0)+'" style="width:90px"></label>';
    }).join('');
    var cut=Object.keys(r.cutoffs||{}).map(function(k){
      var c=r.cutoffs[k]||{};
      return '<div style="font-size:12px;margin-top:4px">'+esc(k)+' corte <input data-cut="'+esc(k)+'" value="'+esc(c.def||'')+'" style="width:70px"> vie <input data-cutfri="'+esc(k)+'" value="'+esc((c.byDay&&c.byDay[5])||'')+'" style="width:70px"> dom <input data-cutsun="'+esc(k)+'" value="'+esc((c.byDay&&c.byDay[0])||'')+'" style="width:70px"> · por confirmar</div>';
    }).join('');
    var clo=keys().map(function(co){
      var list=((r.closuresByCo||{})[co]||[]).join(', ');
      return '<label style="display:block;font-size:12px;margin-top:4px">'+esc(coName(co))+' cierres <input data-clo="'+esc(co)+'" value="'+esc(list)+'" style="width:70%"></label>';
    }).join('');
    var globalClose=[]; try{ globalClose=JSON.parse(localStorage.getItem('precios_closures_v1')||'[]')||[]; }catch(e){}
    var fixed=(r.fixed||[]).map(function(x){ return (x.match||'')+'='+(x.co||'')+(x.fallback?(' / '+x.fallback):'')+(x.store?(' @'+x.store):''); }).join('\n');
    var ov=document.createElement('div'); ov.id='_rulesOv';
    ov.style.cssText='position:fixed;inset:0;background:rgba(15,37,87,.55);z-index:99999;display:flex;align-items:center;justify-content:center;padding:14px';
    ov.innerHTML='<div style="background:#fff;border-radius:14px;max-width:560px;width:100%;padding:16px;max-height:86vh;overflow:auto">'
      +'<b>Reglas de pedido</b><div style="font-size:12px;color:#475569;margin:6px 0">Mínimos por tienda. Los cortes de hora están marcados por confirmar.</div>'
      +minInputs+cut+clo
      +'<div style="margin-top:8px;font-size:12px;font-weight:700">Cierres generales (todos los proveedores), AAAA-MM-DD separados por coma</div>'
      +'<input id="_globClo" value="'+esc((globalClose||[]).join(', '))+'" style="width:100%">'
      +'<div style="margin-top:8px;font-size:12px;font-weight:700">Reglas: TEXTO=proveedor / respaldo @tienda</div>'
      +'<textarea id="_fxTxt" style="width:100%;height:120px">'+esc(fixed)+'</textarea>'
      +'<div style="display:flex;gap:8px;margin-top:10px"><button class="btn btn-gray" id="_rulesX" style="flex:1">Cerrar</button><button class="btn btn-green" id="_rulesS" style="flex:1">Guardar</button></div></div>';
    document.body.appendChild(ov);
    ov.querySelector('#_rulesX').onclick=function(){ ov.remove(); };
    ov.querySelector('#_rulesS').onclick=function(){
      ov.querySelectorAll('[data-min]').forEach(function(inp){ r.mins[inp.getAttribute('data-min')]=parseFloat(inp.value)||0; });
      r.cutoffs=r.cutoffs||{};
      ov.querySelectorAll('[data-cut]').forEach(function(inp){ var k=inp.getAttribute('data-cut'); r.cutoffs[k]=r.cutoffs[k]||{confirm:true, byDay:{}}; r.cutoffs[k].def=inp.value.trim(); r.cutoffs[k].label=inp.value.trim()||r.cutoffs[k].label; });
      ov.querySelectorAll('[data-cutfri]').forEach(function(inp){ var k=inp.getAttribute('data-cutfri'); r.cutoffs[k]=r.cutoffs[k]||{byDay:{}}; r.cutoffs[k].byDay=r.cutoffs[k].byDay||{}; if(inp.value.trim()) r.cutoffs[k].byDay[5]=inp.value.trim(); });
      ov.querySelectorAll('[data-cutsun]').forEach(function(inp){ var k=inp.getAttribute('data-cutsun'); r.cutoffs[k]=r.cutoffs[k]||{byDay:{}}; r.cutoffs[k].byDay=r.cutoffs[k].byDay||{}; if(inp.value.trim()) r.cutoffs[k].byDay[0]=inp.value.trim(); });
      r.closuresByCo=r.closuresByCo||{};
      ov.querySelectorAll('[data-clo]').forEach(function(inp){ r.closuresByCo[inp.getAttribute('data-clo')]=(inp.value||'').split(',').map(function(s){ return s.trim(); }).filter(Boolean); });
      try{ localStorage.setItem('precios_closures_v1', JSON.stringify(((document.getElementById('_globClo')||{}).value||'').split(',').map(function(s){ return s.trim(); }).filter(Boolean))); }catch(e){}
      var fixed2=[];
      (document.getElementById('_fxTxt').value||'').split(/\n/).forEach(function(ln){
        var store=''; var at=ln.split('@'); if(at[1]){ store=at[1].trim(); ln=at[0]; }
        var fb=''; var sl=ln.split('/'); if(sl[1]){ fb=sl[1].trim(); ln=sl[0]; }
        var p=ln.split('='); if(p.length<2) return;
        fixed2.push({match:p[0].trim(), co:p[1].trim(), fallback:fb, store:store});
      });
      r.fixed=keepOnlyFlags(r.fixed, fixed2); r.v=2; saveRules(r); ov.remove(); toast('✅ Reglas guardadas');
    };
  };

  function boot(){
    setTimeout(function(){ try{ seedDefaults(); }catch(e){} }, 3200);
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window._ppR2={parsePackFromName:parsePackFromName, packOf:packOf, caseSaving:caseSaving, vendorClosed:vendorClosed, defaultRules:defaultRules, seedDefaults:seedDefaults, migrateRules:migrateRules, ruleFor:ruleFor, unitPrice:unitPrice, liveLedger:liveLedger, keepOnlyFlags:keepOnlyFlags};
})();
