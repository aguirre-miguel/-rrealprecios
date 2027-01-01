/* PreciosPro Atlanta v158 — seguridad, historial, análisis y limpieza.
   No borra datos solo. Compatible con la fila app_state (id=main). */
(function(){
  'use strict';
  var MARKET = 'main';
  var HASH_KEY = 'precios_pw_hash_v1';
  var RULES_KEY = 'precios_vendor_rules_v1';
  var CLOSURE_KEY = 'precios_closures_v1';
  var REVIEW_KEY = 'precios_price_review_v1';
  var META_KEY = 'precios_hist_meta_v1';
  var SNAP_KEY = '_ppLastSnap';

  function es(){ try{ return currentLang!=='en'; }catch(e){ return true; } }
  function toast(m){ try{ showToast(m); }catch(e){} }
  function jget(k,d){ try{ var v=JSON.parse(localStorage.getItem(k)||'null'); return v==null?d:v; }catch(e){ return d; } }
  function jset(k,v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function money(v){ return '$'+(Number(v)||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}); }
  function coName(k){ try{ return (CO_NAMES&&CO_NAMES[k])||k; }catch(e){ return k; } }

  /* ---------- SHA-256 síncrono (el candado de la UI es síncrono) ---------- */
  function sha256(ascii){
    function rr(n,x){ return (x>>>n)|(x<<(32-n)); }
    var mathPow=Math.pow, maxWord=mathPow(2,32), result='', words=[], asciiBitLength=ascii.length*8;
    var hash=sha256.h=sha256.h||[], k=sha256.k=sha256.k||[], primeCounter=k.length, isComposite={};
    for(var candidate=2; primeCounter<64; candidate++){
      if(!isComposite[candidate]){
        for(var i=0;i<313;i+=candidate) isComposite[i]=candidate;
        hash[primeCounter]=(mathPow(candidate,0.5)*maxWord)|0;
        k[primeCounter++]=(mathPow(candidate,1/3)*maxWord)|0;
      }
    }
    ascii+='\x80';
    while(ascii.length%64-56) ascii+='\x00';
    for(i=0;i<ascii.length;i++){
      var j=ascii.charCodeAt(i);
      if(j>>8) return '';
      words[i>>2]|=j<<((3-i)%4)*8;
    }
    words[words.length]=((asciiBitLength/maxWord)|0);
    words[words.length]=(asciiBitLength);
    for(j=0;j<words.length;){
      var w=words.slice(j,j+=16), oldHash=hash.slice(0);
      hash=hash.slice(0,8);
      for(i=0;i<64;i++){
        var w15=w[i-15], w2=w[i-2], a=hash[0], e=hash[4];
        var temp1=hash[7]
          +(rr(6,e)^rr(11,e)^rr(25,e))
          +((e&hash[5])^((~e)&hash[6]))
          +k[i]
          +(w[i]=(i<16)?w[i]:(
            w[i-16]
            +(rr(7,w15)^rr(18,w15)^(w15>>>3))
            +w[i-7]
            +(rr(17,w2)^rr(19,w2)^(w2>>>10))
          )|0);
        var temp2=(rr(2,a)^rr(13,a)^rr(22,a))+((a&hash[1])^(a&hash[2])^(hash[1]&hash[2]));
        hash=[(temp1+temp2)|0].concat(hash);
        hash[4]=(hash[4]+temp1)|0;
      }
      for(i=0;i<8;i++) hash[i]=(hash[i]+oldHash[i])|0;
    }
    for(i=0;i<8;i++){
      for(j=3;j+1;j--){
        var b=(hash[i]>>(j*8))&255;
        result+=((b<16)?0:'')+b.toString(16);
      }
    }
    return result;
  }
  function randSalt(){
    var a=new Uint8Array(16);
    if(window.crypto&&window.crypto.getRandomValues) window.crypto.getRandomValues(a);
    else for(var i=0;i<16;i++) a[i]=Math.floor(Math.random()*256);
    return Array.prototype.map.call(a,function(b){ return ('0'+b.toString(16)).slice(-2); }).join('');
  }
  function hashPw(pw, salt){ return sha256(String(salt)+'|'+String(pw)); }

  function readHash(){ return jget(HASH_KEY, null); }
  function migrateLegacyPw(){
    try{
      var legacy=localStorage.getItem('precios_pw_v1');
      if(legacy && !readHash()){
        window._ppSetPassword(legacy);
      }
      if(legacy) localStorage.removeItem('precios_pw_v1');
    }catch(e){}
  }
  window._ppSetPassword=function(pw){
    var salt=randSalt();
    var rec={v:1, salt:salt, hash:hashPw(pw, salt), updatedAt:new Date().toISOString()};
    jset(HASH_KEY, rec);
    try{ localStorage.removeItem('precios_pw_v1'); }catch(e){}
    return rec;
  };
  window._ppVerifyPwSync=function(pw){
    migrateLegacyPw();
    var rec=readHash();
    if(!rec||!rec.salt||!rec.hash) return false;
    return hashPw(String(pw||''), rec.salt)===rec.hash;
  };
  window._ppHasPassword=function(){ migrateLegacyPw(); var rec=readHash(); return !!(rec&&rec.hash); };

  function ensurePasswordSetup(){
    migrateLegacyPw();
    if(window._ppHasPassword()) return;
    if(document.getElementById('_ppPwSetup')) return;
    var ov=document.createElement('div');
    ov.id='_ppPwSetup';
    ov.style.cssText='position:fixed;inset:0;background:rgba(15,37,87,.72);z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.innerHTML='<div style="background:#fff;border-radius:14px;max-width:420px;width:100%;padding:18px">'
      +'<div style="font-size:16px;font-weight:800;color:#0f2557;margin-bottom:6px">Crea la contraseña de PreciosPro</div>'
      +'<div style="font-size:12px;color:#475569;line-height:1.5;margin-bottom:10px">La contraseña ya no viene escrita en la página. Elige una de al menos 8 caracteres. Se guarda cifrada y se sincroniza entre dispositivos. Esto protege la pantalla; la nube se protege con el inicio de sesión de Supabase.</div>'
      +'<input id="_ppPwA" type="password" placeholder="Nueva contraseña" style="width:100%;padding:10px;border:1.5px solid #d0d8e8;border-radius:8px;margin-bottom:8px;box-sizing:border-box">'
      +'<input id="_ppPwB" type="password" placeholder="Repite la contraseña" style="width:100%;padding:10px;border:1.5px solid #d0d8e8;border-radius:8px;margin-bottom:8px;box-sizing:border-box">'
      +'<div id="_ppPwErr" style="color:#dc2626;font-size:12px;min-height:16px"></div>'
      +'<button id="_ppPwSave" class="btn btn-green" style="width:100%;margin-top:6px">Guardar contraseña</button></div>';
    document.body.appendChild(ov);
    var saveBtn=document.getElementById('_ppPwSave');
    if(!saveBtn) return;
    saveBtn.onclick=function(){
      var a=(document.getElementById('_ppPwA').value||''), b=(document.getElementById('_ppPwB').value||'');
      var err=document.getElementById('_ppPwErr');
      if(a.length<8){ err.textContent='Mínimo 8 caracteres.'; return; }
      if(a!==b){ err.textContent='Las contraseñas no coinciden.'; return; }
      window._ppSetPassword(a);
      ov.remove();
      toast('✅ Contraseña guardada');
    };
  }

  /* ---------- Auth Supabase (opcional hasta aplicar el SQL) ---------- */
  function authStatus(t,c){ var el=document.getElementById('cloudAuthStatus'); if(el){ el.textContent=t; el.style.color=c||'#64748b'; } }
  window.cloudAuthLogin=async function(){
    var cfg=null; try{ cfg=cloudGetCfg(); }catch(e){}
    if(!cfg||!cfg.url||!cfg.key){ authStatus('Primero conecta la URL y la llave pública.','#dc2626'); return; }
    var email=((document.getElementById('cloudAuthEmail')||{}).value||'').trim();
    var pass=((document.getElementById('cloudAuthPass')||{}).value||'');
    if(!email||!pass){ authStatus('Escribe correo y contraseña de la nube.','#dc2626'); return; }
    authStatus('Entrando…','#d97706');
    try{
      var r=await fetch(cfg.url.replace(/\/+$/,'')+'/auth/v1/token?grant_type=password',{
        method:'POST',
        headers:{'apikey':cfg.key,'Content-Type':'application/json'},
        body:JSON.stringify({email:email,password:pass})
      });
      var body=await r.json().catch(function(){ return {}; });
      if(!r.ok||!body.access_token){ authStatus('No se pudo entrar. Revisa el correo o si Auth ya está activo.','#dc2626'); return; }
      sessionStorage.setItem('precios_sb_access', body.access_token);
      if(body.refresh_token) localStorage.setItem('precios_sb_refresh', body.refresh_token);
      localStorage.setItem('precios_sb_email', email);
      document.getElementById('cloudAuthPass').value='';
      authStatus('Sesión de nube activa: '+email,'#16a085');
      try{ cloudPull(true); }catch(e){}
    }catch(e){ authStatus('Error de conexión al iniciar sesión.','#dc2626'); }
  };
  window.cloudAuthLogout=function(){
    try{ sessionStorage.removeItem('precios_sb_access'); }catch(e){}
    try{ localStorage.removeItem('precios_sb_refresh'); }catch(e){}
    authStatus('Sesión de nube cerrada.','#64748b');
  };
  async function refreshAuth(){
    var cfg=null; try{ cfg=cloudGetCfg(); }catch(e){}
    var rt=null; try{ rt=localStorage.getItem('precios_sb_refresh'); }catch(e){}
    if(!cfg||!cfg.url||!cfg.key||!rt) return;
    try{
      var r=await fetch(cfg.url.replace(/\/+$/,'')+'/auth/v1/token?grant_type=refresh_token',{
        method:'POST', headers:{'apikey':cfg.key,'Content-Type':'application/json'},
        body:JSON.stringify({refresh_token:rt})
      });
      var body=await r.json().catch(function(){ return {}; });
      if(r.ok&&body.access_token){
        sessionStorage.setItem('precios_sb_access', body.access_token);
        if(body.refresh_token) localStorage.setItem('precios_sb_refresh', body.refresh_token);
      }
    }catch(e){}
  }

  /* ---------- Historial completo + alertas ---------- */
  function histCount(h){
    var n=0; Object.keys(h||{}).forEach(function(id){ if(Array.isArray(h[id])) n+=h[id].length; }); return n;
  }
  function activeCount(){
    try{ return data.filter(function(r){ return r.id&&!r.inactive; }).length; }catch(e){ return 0; }
  }
  window._ppExportPriceHistory=function(){
    try{
      var h=loadPriceHistory(), rows=['producto_id,fecha,proveedor,precio'];
      Object.keys(h).forEach(function(id){
        (h[id]||[]).forEach(function(e){
          Object.keys(e).forEach(function(k){
            if(k==='date') return;
            if(e[k]==null||e[k]==='') return;
            rows.push([id,e.date,k,e[k]].join(','));
          });
        });
      });
      var blob=new Blob([rows.join('\n')],{type:'text/csv'});
      var a=document.createElement('a'); a.href=URL.createObjectURL(blob);
      a.download='preciospro-historial-precios.csv'; document.body.appendChild(a); a.click(); a.remove();
    }catch(e){}
  };
  window._ppOnPriceHist=function(id, entry, all){
    try{
      var prev=null;
      var list=(all&&all[id])||[];
      if(list.length>=2) prev=list[list.length-2];
      if(prev){
        coKeys().forEach(function(co){
          var a=Number(prev[co]), b=Number(entry[co]);
          if(!(a>0)||!(b>0)) return;
          var pct=Math.abs(b-a)/a*100;
          if(pct>=25){
            var q=jget(REVIEW_KEY,[]);
            q.unshift({id:id, co:co, old:a, nw:b, pct:pct, at:entry.date, status:'pendiente'});
            jset(REVIEW_KEY, q.slice(0,400));
          }
        });
      }
    }catch(e){}
    checkShrinkAlert(all);
    pushHistoryEvent(id, entry);
  };
  function checkShrinkAlert(h){
    var meta=jget(META_KEY,{});
    var nowH=histCount(h||loadPriceHistory());
    var nowP=activeCount();
    var alerts=[];
    if(meta.histCount && nowH<meta.histCount) alerts.push('El historial de precios bajó de '+meta.histCount+' a '+nowH+' registros.');
    if(meta.prodCount && nowP<meta.prodCount-2) alerts.push('Los productos activos bajaron de '+meta.prodCount+' a '+nowP+'.');
    meta.histCount=Math.max(meta.histCount||0, nowH);
    meta.prodCount=nowP;
    meta.at=new Date().toISOString();
    jset(META_KEY, meta);
    if(alerts.length) showAlertBanner(alerts.join(' '));
  }
  function showAlertBanner(msg){
    var el=document.getElementById('_ppAlert');
    if(!el){
      el=document.createElement('div'); el.id='_ppAlert';
      el.style.cssText='position:fixed;left:50%;transform:translateX(-50%);top:60px;z-index:10002;background:#7f1d1d;color:#fff;border-radius:12px;padding:11px 14px;max-width:92vw;font-size:13px;font-weight:700;box-shadow:0 10px 30px rgba(0,0,0,.3)';
      document.body.appendChild(el);
    }
    el.textContent='⚠️ '+msg;
  }
  async function cloudRest(path, opts){
    var cfg=cloudGetCfg(); if(!cfg||!cfg.url||!cfg.key) return null;
    opts=opts||{};
    var headers=Object.assign({'apikey':cfg.key,'Authorization':'Bearer '+(sessionStorage.getItem('precios_sb_access')||cfg.key),'Content-Type':'application/json'}, opts.headers||{});
    return fetch(cfg.url.replace(/\/+$/,'')+path, Object.assign({}, opts, {headers:headers}));
  }
  var _histBatch=[], _histTimer=null;
  function pushHistoryEvent(id, entry){
    try{
      if(!cloudOn()) return;
      var prev=null;
      try{ var h=loadPriceHistory(); var list=(h&&h[id])||[]; if(list.length>=2) prev=list[list.length-2]; }catch(e){}
      if(prev){
        var same=true;
        Object.keys(entry).forEach(function(k){ if(k!=='date' && String(prev[k])!==String(entry[k])) same=false; });
        if(same) return;
      }
      _histBatch.push({market:MARKET, product_id:id, recorded_at:entry.date, prices:entry});
      if(_histTimer) return;
      _histTimer=setTimeout(flushHistoryBatch, 4000);
    }catch(e){}
  }
  async function flushHistoryBatch(){
    _histTimer=null;
    var batch=_histBatch.splice(0, _histBatch.length);
    if(!batch.length) return;
    try{ await cloudRest('/rest/v1/price_history_events',{method:'POST',headers:{'Prefer':'return=minimal'},body:JSON.stringify(batch)}); }catch(e){}
  }
  async function dailySnapshot(){
    try{
      var day=new Date().toLocaleDateString('en-CA',{timeZone:'America/New_York'});
      if(localStorage.getItem(SNAP_KEY)===day) return;
      var payload={market:MARKET, snap_date:day, product_count:activeCount(), history_count:histCount(loadPriceHistory()), data:cloudCollect()};
      localStorage.setItem(SNAP_KEY, day);
      jset('_ppLocalSnap', {day:day, product_count:payload.product_count, history_count:payload.history_count});
      if(cloudOn()){
        await cloudRest('/rest/v1/app_snapshots',{method:'POST',headers:{'Prefer':'return=minimal'},body:JSON.stringify([payload])});
      }
    }catch(e){}
  }

  /* ---------- Empaque, reglas, mínimos, feriados ---------- */
  function rules(){
    var r=jget(RULES_KEY,null);
    if(!r||typeof r!=='object') r={};
    if(!r.mins) r.mins={aa:500};
    if(!Array.isArray(r.fixed)) r.fixed=[];
    return r;
  }
  function saveRules(r){ jset(RULES_KEY, r); }
  function closures(){ var a=jget(CLOSURE_KEY,[]); return Array.isArray(a)?a:[]; }
  function ymd(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
  function nthWeekday(year, month, weekday, n){
    var d=new Date(year, month, 1), c=0;
    while(d.getMonth()===month){ if(d.getDay()===weekday){ c++; if(c===n) return ymd(d); } d.setDate(d.getDate()+1); }
    return '';
  }
  function lastWeekday(year, month, weekday){
    var d=new Date(year, month+1, 0);
    while(d.getDay()!==weekday) d.setDate(d.getDate()-1);
    return ymd(d);
  }
  function usHolidays(year){
    return [
      year+'-01-01', year+'-06-19', year+'-07-04', year+'-11-11', year+'-12-25',
      nthWeekday(year,0,1,3), nthWeekday(year,1,1,3), lastWeekday(year,4,1),
      nthWeekday(year,8,1,1), nthWeekday(year,10,4,4)
    ];
  }
  function isClosed(dateStr){
    var y=parseInt(dateStr.slice(0,4),10);
    if(usHolidays(y).indexOf(dateStr)>=0) return 'feriado';
    if(closures().indexOf(dateStr)>=0) return 'cierre';
    return '';
  }
  function deliveryDate(){
    var el=document.getElementById('orderDeliveryDate');
    if(el&&el.value) return el.value;
    var d=new Date(); d.setDate(d.getDate()+1);
    return ymd(d);
  }
  function packOf(item, co){
    try{
      var p=(loadPack()||{})[item.id];
      if(p&&p.byCo&&p.byCo[co]&&Number(p.byCo[co].q)>0) return {q:Number(p.byCo[co].q), u:p.byCo[co].u||p.u||''};
      if(p&&Number(p.q)>0) return {q:Number(p.q), u:p.u||''};
    }catch(e){}
    var name=String(item.d||'');
    var m=name.match(/(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
    if(m) return {q:parseFloat(m[1])*parseFloat(m[2]), u:'pza', parsed:true};
    m=name.match(/\bX\s*(\d+(?:\.\d+)?)\s*CT\b/i);
    if(m) return {q:parseFloat(m[1]), u:'pza', parsed:true};
    return null;
  }
  function unitPrice(item, co, price){
    var pk=packOf(item, co);
    if(pk&&pk.q>0) return price/pk.q;
    return price;
  }
  function fixedVendor(item){
    var rs=rules().fixed||[];
    var name=String(item.d||'').toUpperCase();
    for(var i=0;i<rs.length;i++){
      var r=rs[i]; if(!r||!r.co) continue;
      if(r.id && r.id===item.id) return r.co;
      if(r.match && name.indexOf(String(r.match).toUpperCase())>=0) return r.co;
    }
    return '';
  }

  function lineCost(item, co){
    var p=item[co]; if(p==null) return null;
    return Number(p)*Number(item.qty||0);
  }

  window.analyzeOrder=function(){
    if(!orderItems.length) return;
    if(!getLocation()){
      var sel=document.getElementById('orderLocation');
      if(sel){ sel.style.border='2px solid #e74c3c'; sel.focus(); setTimeout(function(){ sel.style.border=''; },2500); }
      toast('⚠️ Selecciona la locación primero'); return;
    }
    var deliv=deliveryDate();
    var delivDay=new Date(deliv+'T12:00:00').getDay();
    var closed=isClosed(deliv);
    var totals={}, counts={}, best={}, byCompany={};
    coKeys().forEach(function(k){ totals[k]=0; counts[k]=0; best[k]=0; byCompany[k]=[]; });
    var validItems=orderItems.filter(function(i){ return !i.notFound && coVals(i).some(function(v){ return v!==null; }); });
    var noPriceItems=orderItems.filter(function(i){ return !i.notFound && coVals(i).every(function(v){ return v===null; }); });
    var sinDonde=[];
    noPriceItems.forEach(function(i){ i._why='noprice'; });
    var assigned=[];
    validItems.forEach(function(item){
      var prices=coPick(item);
      var avail=Object.entries(prices).filter(function(kv){ return kv[1]!==null && !_isCoBlocked(kv[0]); });
      if(!avail.length){ item._why='blocked'; sinDonde.push(item); return; }
      var rule=fixedVendor(item);
      var bestCo=null, bestScore=Infinity, bestCase=null;
      avail.forEach(function(kv){
        var co=kv[0], price=kv[1];
        var score=unitPrice(item, co, price);
        if(rule && co===rule) score=-1;
        if(score<bestScore){ bestScore=score; bestCo=co; bestCase=price; }
      });
      avail.forEach(function(kv){ totals[kv[0]]+=kv[1]*item.qty; counts[kv[0]]++; });
      if(bestCo){
        best[bestCo]++;
        var row=Object.assign({}, item, {bestPrice:bestCase, bestCo:bestCo, unitBest:bestScore, pack:packOf(item, bestCo)});
        byCompany[bestCo].push(row);
        assigned.push(row);
      }
    });

    var recs=rules(), mins=recs.mins||{};
    var assignedTotals={}; coKeys().forEach(function(k){ assignedTotals[k]=0; });
    assigned.forEach(function(row){ assignedTotals[row.bestCo]+=Number(row.bestPrice)*Number(row.qty||0); });
    var proposals=[];
    coKeys().forEach(function(co){
      var min=Number(mins[co]||0);
      if(!(min>0) || !(assignedTotals[co]>0) || assignedTotals[co]>=min) return;
      var fill=[], fillGain=0;
      assigned.forEach(function(row){
        if(row.bestCo===co) return;
        if(row[co]==null || _isCoBlocked(co)) return;
        if(Number(row[co])<=Number(row.bestPrice)+0.001){
          fill.push(row);
          fillGain+=Number(row[co])*Number(row.qty||0);
        }
      });
      var canFill=assignedTotals[co]+fillGain>=min;
      var dropExtra=0, dropMoves=[];
      (byCompany[co]||[]).forEach(function(row){
        var alt=null, altP=Infinity;
        coKeys().forEach(function(k){
          if(k===co || row[k]==null || _isCoBlocked(k)) return;
          if(Number(row[k])<altP){ altP=Number(row[k]); alt=k; }
        });
        if(alt){ dropMoves.push({row:row, to:alt, extra:(altP-Number(row.bestPrice))*Number(row.qty||0)}); dropExtra+=(altP-Number(row.bestPrice))*Number(row.qty||0); }
      });
      proposals.push({co:co, min:min, total:assignedTotals[co], canFill:canFill, fill:fill, dropMoves:dropMoves, dropExtra:dropExtra});
    });

    var warnCos=coKeys().filter(function(co){ return byCompany[co]&&byCompany[co].length && coDays(co).length && coDays(co).indexOf(delivDay)<0; });
    var box=document.getElementById('deliveryWarn');
    if(box){
      var dN=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
      var chips=['D','L','M','X','J','V','S'];
      var html='';
      if(closed) html+='<div style="font-weight:700">⚠️ La fecha de entrega '+esc(deliv)+' cae en '+closed+'. Confirma si el proveedor trabaja ese día.</div>';
      if(warnCos.length){
        html+='<div style="font-weight:700;margin-top:4px">⚠️ Entrega el '+dN[delivDay]+' '+esc(deliv)+'. No es día de entrega de:</div>';
        html+=warnCos.map(function(co){ var ds=coDays(co).map(function(d){ return chips[d]; }).join(', '); return '<div style="margin-top:4px"><span style="font-weight:700">'+esc(coName(co))+'</span> — entrega: <strong>'+(ds||'—')+'</strong></div>'; }).join('');
      }
      proposals.forEach(function(p){
        html+='<div style="margin-top:8px;font-weight:700">⚠️ '+esc(coName(p.co))+' queda en '+money(p.total)+' y el mínimo es '+money(p.min)+' por tienda.</div>';
        if(p.canFill){
          html+='<div>Sin subir costo: pasar a '+esc(coName(p.co))+' estos productos donde su precio no es mayor:</div><ul style="margin:4px 0 0 16px">';
          p.fill.slice(0,8).forEach(function(row){ html+='<li>'+esc(dispName(row.d))+' ×'+row.qty+' · '+money(row[p.co])+'</li>'; });
          html+='</ul>';
        } else {
          html+='<div>No alcanza el mínimo sin subir costo. Si no se puede completar, la opción más barata es mover sus líneas al siguiente proveedor';
          if(p.dropExtra>0) html+=' (costo extra '+money(p.dropExtra)+')';
          else html+=' (sin aumento)';
          html+='.</div>';
        }
      });
      if(html){ box.innerHTML=html; box.style.display='block'; }
      else { box.style.display='none'; box.innerHTML=''; }
    }

    var cardsHtml='';
    coKeys().forEach(function(co){
      if(!assignedTotals[co] && !totals[co]) return;
      cardsHtml+='<div class="sc"><h3 style="color:'+(CO_COLORS[co]||'#1e3a7a')+'">'+esc(coName(co))+'</h3><div class="tot">'+money(assignedTotals[co]||0)+'</div><div class="sub">'+(byCompany[co]||[]).length+' ítems asignados · '+best[co]+' más baratos por unidad</div></div>';
    });
    document.getElementById('summaryGrid').innerHTML=cardsHtml;

    var detHtml='';
    validItems.forEach(function(item){
      var prices=coPick(item);
      var avail=Object.entries(prices).filter(function(kv){ return kv[1]!==null && !_isCoBlocked(kv[0]); });
      var bestCo=null, bestScore=Infinity;
      var rule=fixedVendor(item);
      avail.forEach(function(kv){
        var score=unitPrice(item, kv[0], kv[1]);
        if(rule && kv[0]===rule) score=-1;
        if(score<bestScore){ bestScore=score; bestCo=kv[0]; }
      });
      var cell=function(co){
        var v=prices[co];
        if(_isCoBlocked(co)) return '<td class="num" style="color:#cbd5e1">🔒</td>';
        if(v===null) return '<td class="num" style="color:#cbd5e1">—</td>';
        var pk=packOf(item, co);
        var extra=pk?('<div style="font-size:10px;color:#64748b">'+money(v/pk.q)+' / '+esc(pk.u||'u')+'</div>'):'';
        var cls=(co===bestCo)?'green':'';
        return '<td class="num"><span class="'+cls+'">'+money(v)+'</span>'+extra+'</td>';
      };
      detHtml+='<tr><td>'+esc(dispName(item.d))+'</td><td class="num">'+item.qty+'</td>'+coKeys().map(cell).join('')+'<td>'+(bestCo?'<span style="color:'+(CO_COLORS[bestCo]||'#1e3a7a')+';font-weight:700">'+esc(coName(bestCo))+'</span>':'—')+'</td></tr>';
    });
    var head=document.getElementById('resultHeadRow');
    if(head) head.innerHTML='<th>Producto</th><th>Cant.</th>'+coKeys().map(function(k){ return '<th>'+esc(coName(k))+'</th>'; }).join('')+'<th>Recomendación</th>';
    document.getElementById('resultTbody').innerHTML=detHtml;

    var nfItems=orderItems.filter(function(i){ return i.notFound; }).concat(noPriceItems, sinDonde);
    var nfs=document.getElementById('notFoundSection');
    if(nfs){
      if(nfItems.length){
        document.getElementById('notesContent').innerHTML=nfItems.map(function(i){ return '<div>□ '+esc(i.d)+' ×'+i.qty+'</div>'; }).join('');
        nfs.style.display='block';
      } else nfs.style.display='none';
    }
    try{ showSavings(validItems); }catch(e){}
    lastAnalysis={totals:assignedTotals, byCompany:byCompany, noPrice:nfItems, winnerCo:null, orderItems:orderItems.slice(), deliveryDate:deliv, proposals:proposals};
    try{ saveToHistory(assignedTotals, null, Object.entries(assignedTotals).filter(function(x){ return x[1]>0; })); }catch(e){}
    try{ trackOrderFreq(orderItems); }catch(e){}
    document.getElementById('analysisResult').style.display='block';
    try{ document.getElementById('analysisResult').scrollIntoView({behavior:'smooth', block:'start'}); }catch(e){}
  };

  /* ---------- Limpieza: solo reporte ---------- */
  function normName(s){
    try{ return dispName(s).toUpperCase().replace(/[^A-Z0-9 ]/g,' ').replace(/\s+/g,' ').trim(); }
    catch(e){ return String(s||'').toUpperCase(); }
  }
  window.buildHygieneReport=function(){
    var prods=(data||[]).filter(function(r){ return r.id; });
    var active=prods.filter(function(p){ return !p.inactive; });
    var byName={};
    active.forEach(function(p){ var k=normName(p.d); (byName[k]=byName[k]||[]).push(p); });
    var dups=Object.keys(byName).filter(function(k){ return byName[k].length>1; }).map(function(k){ return byName[k]; });
    var aliases=jget('precios_alias_v1',{});
    var badAlias=[];
    Object.keys(aliases||{}).forEach(function(a){
      var id=aliases[a];
      var p=prods.find(function(x){ return x.id===id; });
      if(!p || p.inactive) badAlias.push({alias:a, id:id, name:p?p.d:'(no existe)'});
    });
    var stale=[], cutoff=Date.now()-30*86400000;
    active.forEach(function(p){
      var t=p.updatedAt?Date.parse(p.updatedAt):NaN;
      if(!p.updatedAt || isNaN(t) || t<cutoff) stale.push(p);
    });
    var inactiveSame=[];
    prods.filter(function(p){ return p.inactive; }).forEach(function(p){
      var k=normName(p.d);
      if(byName[k]) inactiveSame.push(p);
    });
    return {dups:dups, badAlias:badAlias, stale:stale, inactiveSame:inactiveSame, active:active.length};
  };
  window.openHygieneReport=function(){
    var rep=window.buildHygieneReport();
    var ov=document.getElementById('_hygOv'); if(ov) ov.remove();
    ov=document.createElement('div'); ov.id='_hygOv';
    ov.style.cssText='position:fixed;inset:0;background:rgba(15,37,87,.55);z-index:99999;display:flex;align-items:center;justify-content:center;padding:14px';
    function block(title, n, body){ return '<div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px;margin-bottom:8px"><b>'+title+' ('+n+')</b><div style="font-size:12px;margin-top:6px;line-height:1.45">'+body+'</div></div>'; }
    var dupHtml=rep.dups.length?rep.dups.map(function(g){ return '<div>'+g.map(function(p){ return esc(p.id)+' · '+esc(dispName(p.d))+' · LC '+money(p.lc)+' · AA '+money(p.aa); }).join('<br>')+'</div>'; }).join('<hr>'):'Ninguno';
    var alHtml=rep.badAlias.length?rep.badAlias.map(function(x){ return esc(x.alias)+' → '+esc(x.id)+' '+esc(x.name); }).join('<br>'):'Ninguno';
    var stHtml=rep.stale.length?rep.stale.slice(0,40).map(function(p){ return esc(dispName(p.d))+(p.updatedAt?(' · '+esc(String(p.updatedAt).slice(0,10))):' · sin fecha'); }).join('<br>')+(rep.stale.length>40?'<br>…':'') : 'Ninguno';
    ov.innerHTML='<div style="background:#fff;border-radius:14px;max-width:640px;width:100%;max-height:86vh;overflow:auto;padding:16px">'
      +'<div style="display:flex;justify-content:space-between;align-items:center"><b>Reporte de limpieza</b><button onclick="document.getElementById(\'_hygOv\').remove()" style="border:none;background:none;font-size:18px;cursor:pointer">×</button></div>'
      +'<div style="font-size:12px;color:#475569;margin:6px 0 10px">Solo muestra hallazgos. No borra ni combina nada. '+rep.active+' productos activos.</div>'
      +block('Nombres duplicados activos', rep.dups.length, dupHtml)
      +block('Alias que apuntan a productos inactivos o inexistentes', rep.badAlias.length, alHtml)
      +block('Precios sin actualizar en más de 30 días', rep.stale.length, stHtml)
      +block('Inactivos con el mismo nombre que uno activo', rep.inactiveSame.length, rep.inactiveSame.slice(0,30).map(function(p){ return esc(p.id)+' · '+esc(dispName(p.d)); }).join('<br>')||'Ninguno')
      +'</div>';
    ov.onclick=function(e){ if(e.target===ov) ov.remove(); };
    document.body.appendChild(ov);
  };

  window.openPriceReviewQueue=function(){
    var q=jget(REVIEW_KEY,[]);
    var ov=document.createElement('div');
    ov.style.cssText='position:fixed;inset:0;background:rgba(15,37,87,.55);z-index:99999;display:flex;align-items:center;justify-content:center;padding:14px';
    var rows=q.length?q.slice(0,80).map(function(x,i){
      var p=(data||[]).find(function(r){ return r.id===x.id; });
      return '<div style="display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid #eef0f5;font-size:12px"><span>'+esc(p?dispName(p.d):x.id)+' · '+esc(coName(x.co))+'<br>'+money(x.old)+' → '+money(x.nw)+' ('+x.pct.toFixed(1)+'%)</span><button class="btn btn-gray" data-i="'+i+'">Revisado</button></div>';
    }).join(''):'<div style="padding:16px;color:#16a085">No hay cambios grandes pendientes.</div>';
    ov.innerHTML='<div style="background:#fff;border-radius:14px;max-width:560px;width:100%;max-height:86vh;overflow:auto;padding:16px"><div style="display:flex;justify-content:space-between"><b>Cambios de precio de 25% o más</b><button id="_rvX" style="border:none;background:none;font-size:18px">×</button></div><div style="font-size:12px;color:#475569;margin:6px 0">El precio ya se guardó. Esta lista es para revisarlo.</div>'+rows+'</div>';
    document.body.appendChild(ov);
    ov.querySelector('#_rvX').onclick=function(){ ov.remove(); };
    ov.onclick=function(e){ if(e.target===ov) ov.remove(); };
    ov.querySelectorAll('button[data-i]').forEach(function(btn){
      btn.onclick=function(){
        var i=parseInt(btn.getAttribute('data-i'),10);
        var list=jget(REVIEW_KEY,[]);
        if(list[i]) list[i].status='revisado';
        jset(REVIEW_KEY, list.filter(function(x){ return x.status!=='revisado'; }));
        ov.remove(); window.openPriceReviewQueue();
      };
    });
  };

  window.exportMarginEdgeCsv=function(){
    var rows=['producto_id,descripcion,unidad,empaque_cant,empaque_unidad,proveedor,precio,precio_unidad,actualizado'];
    (data||[]).forEach(function(p){
      if(!p.id||p.inactive) return;
      coKeys().forEach(function(co){
        if(p[co]==null) return;
        var pk=packOf(p, co);
        rows.push([p.id, '"'+String(dispName(p.d)).replace(/"/g,'""')+'"', p.unit||'', pk?pk.q:'', pk?pk.u:'', coName(co), p[co], pk?(p[co]/pk.q).toFixed(4):'', p.updatedAt||''].join(','));
      });
    });
    var blob=new Blob([rows.join('\n')],{type:'text/csv'});
    var a=document.createElement('a'); a.href=URL.createObjectURL(blob);
    a.download='preciospro-para-facturas.csv'; document.body.appendChild(a); a.click(); a.remove();
    toast('✅ CSV descargado');
  };

  window.openVendorRules=function(){
    var r=rules();
    var ov=document.createElement('div');
    ov.id='_rulesOv';
    ov.style.cssText='position:fixed;inset:0;background:rgba(15,37,87,.55);z-index:99999;display:flex;align-items:center;justify-content:center;padding:14px';
    var minInputs=coKeys().map(function(co){
      return '<label style="display:flex;justify-content:space-between;gap:8px;margin:4px 0;font-size:12px">'+esc(coName(co))+' mínimo $<input data-min="'+co+'" type="number" min="0" step="1" value="'+(r.mins[co]||0)+'" style="width:90px"></label>';
    }).join('');
    ov.innerHTML='<div style="background:#fff;border-radius:14px;max-width:520px;width:100%;padding:16px;max-height:86vh;overflow:auto">'
      +'<b>Reglas de pedido</b>'
      +'<div style="font-size:12px;color:#475569;margin:6px 0 10px">Los mínimos se aplican por tienda y por pedido. All American empieza en $500.</div>'
      +minInputs
      +'<div style="margin-top:10px;font-size:12px;font-weight:700">Cierres extra (AAAA-MM-DD, uno por línea)</div>'
      +'<textarea id="_clTxt" style="width:100%;height:70px">'+esc(closures().join('\n'))+'</textarea>'
      +'<div style="margin-top:10px;font-size:12px;font-weight:700">Regla fija: texto del producto = proveedor (lc, aa, lm, bm)</div>'
      +'<textarea id="_fxTxt" style="width:100%;height:70px" placeholder="STRAWS=lc">'+esc((r.fixed||[]).map(function(x){ return (x.match||x.id)+'='+x.co; }).join('\n'))+'</textarea>'
      +'<div style="display:flex;gap:8px;margin-top:10px"><button class="btn btn-gray" id="_rulesX" style="flex:1">Cerrar</button><button class="btn btn-green" id="_rulesS" style="flex:1">Guardar</button></div></div>';
    document.body.appendChild(ov);
    ov.querySelector('#_rulesX').onclick=function(){ ov.remove(); };
    ov.querySelector('#_rulesS').onclick=function(){
      var mins={};
      ov.querySelectorAll('[data-min]').forEach(function(inp){ mins[inp.getAttribute('data-min')]=parseFloat(inp.value)||0; });
      var fixed=[];
      (document.getElementById('_fxTxt').value||'').split(/\n/).forEach(function(ln){
        var p=ln.split('='); if(p.length<2) return;
        fixed.push({match:p[0].trim(), co:p[1].trim()});
      });
      saveRules({mins:mins, fixed:fixed});
      jset(CLOSURE_KEY, (document.getElementById('_clTxt').value||'').split(/\n/).map(function(s){ return s.trim(); }).filter(Boolean));
      ov.remove(); toast('✅ Reglas guardadas');
    };
  };

  function setDefaultDelivery(){
    var el=document.getElementById('orderDeliveryDate');
    if(el && !el.value){
      var d=new Date(); d.setDate(d.getDate()+1);
      el.value=ymd(d);
    }
    var email=document.getElementById('cloudAuthEmail');
    try{ if(email && !email.value) email.value=localStorage.getItem('precios_sb_email')||''; }catch(e){}
    try{ if(sessionStorage.getItem('precios_sb_access')) authStatus('Sesión de nube activa','#16a085'); }catch(e){}
  }

  function boot(){
    migrateLegacyPw();
    ensurePasswordSetup();
    setDefaultDelivery();
    refreshAuth();
    try{ checkShrinkAlert(loadPriceHistory()); }catch(e){}
    setTimeout(function(){ dailySnapshot(); }, 2500);
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  /* export helpers for tests */
  window._ppTest={sha256:sha256, hashPw:hashPw, packOf:packOf, unitPrice:unitPrice, isClosed:isClosed, usHolidays:usHolidays, buildHygieneReport:window.buildHygieneReport};
})();
