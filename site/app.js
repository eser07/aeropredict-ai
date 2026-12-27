'use strict';
(()=>{
 const M=window.AeroMath;
 const SOURCE='https://raw.githubusercontent.com/araxis33/aero-vote-radar/main/docs/data/v3.json';
 const $=id=>document.getElementById(id);
 const money=n=>new Intl.NumberFormat('tr-TR',{style:'currency',currency:'USD',maximumFractionDigits:n>=100?0:2}).format(n);
 const number=n=>new Intl.NumberFormat('tr-TR',{maximumFractionDigits:2}).format(n);
 const date=d=>new Date(d).toLocaleString('tr-TR',{dateStyle:'medium',timeStyle:'short'});
 const state={data:null,mode:'live',shown:12,result:null,loading:false};
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const dateAge=()=>state.data?Math.max(0,Date.now()-Date.parse(state.data.checkedAt))/3600000:Infinity;
 function notice(kind,msg){
  const el=$('data-notice');el.className='data-notice '+kind;
  $('data-notice-text').textContent=msg;
 }
 function input(){
  return {amount:Number($('amount').value),months:$('duration').value==='perpetual'?'perpetual':Number($('duration').value),chain:$('chain').value,count:Number($('count').value)};
 }
 function currentRows(){if(!state.data)return [];const i=input();return M.eligible(state.data.rows,i.chain);}
 function fillStats(){
  if(!state.data)return;
  const rows=state.data.rows;
  $('metric-count').textContent=number(rows.length);
  $('metric-count-note').textContent=state.mode==='example'?'Yalnızca örnek senaryo':`${Object.keys(M.CHAIN_NAMES).length} ağın gözlem kayıtları`;
  $('metric-window').textContent=state.data.windowHours?state.data.windowHours+' saat':'—';
  const age=dateAge();
  $('metric-age').textContent=state.mode==='example'?'ÖRNEK':age<1?'< 1 saat':number(age)+' sa.';
  $('metric-date').textContent=state.mode==='example'?'Gerçek piyasa verisi değildir':date(state.data.checkedAt);
  if(state.mode==='example')notice('warning','Örnek veri kullanılıyor. Bu havuzlar ve dolar tutarları kurgusaldır.');
  else if(age>6)notice('warning','Kaynak gözlemleri '+number(age)+' saat eski. Sonuçlar yalnızca gecikmiş tarihsel senaryo olarak yorumlanmalı.');
  else notice('good','Üçüncü taraf zincir gözlemleri alındı · '+date(state.data.checkedAt)+' · son '+(state.data.windowHours||'—')+' saatlik pencere.');
 }
 function makeExample(){
  const gauges=[
    ['USDC','WETH',50000,6500,4000],['AERO','USDC',46000,5400,1800],['WETH','cbBTC',42000,4800,650],
    ['USDC','EURC',38000,3900,200],['AERO','WETH',60000,5700,1100],['WETH','DAI',27000,2750,300]
  ].map((v,i)=>({chain:'base',pool:'0x'+String(i+1).repeat(40),gauge:'0x'+String(i+7).repeat(40),symbol0:v[0],symbol1:v[1],weight:v[2],feesUsdPerDay:v[3],incentivesUsdPerDay:v[4],partial:false}));
  return M.normalizeFeed({status:'live',checkedAt:new Date().toISOString(),windowHours:96,gauges});
 }
 function compute(){
  try{
   if(!state.data)throw Error('Önce veri kaynağının yüklenmesi gerekiyor.');
   const i=input(),p=M.power(i.amount,i.months);
   state.result=M.optimize(state.data.rows,p,{chain:i.chain,count:i.count});
   renderResult(i);renderMarket();
  }catch(e){state.result=null;$('result-ready').hidden=true;$('result-empty').hidden=false;$('result-empty').querySelector('h4').textContent='Hesaplama yapılamadı';$('result-empty').querySelector('p').textContent=e.message;renderMarket();}
 }
 function renderResult(i){
  const r=state.result;
  $('result-ready').hidden=false;$('result-empty').hidden=true;
  $('result-total').textContent=money(r.total);
  $('result-power').textContent=number(r.stakePower)+' sAERO gücü';
  $('result-fees').textContent=money(r.fees);
  $('result-incentives').textContent=money(r.incentives);
  $('scenario-tag').textContent=state.mode==='example'?'ÖRNEK VERİ':dateAge()>6?'GECİKMİŞ VERİ':'GEÇMİŞ HIZ SENARYOSU';
  const bars=$('result-bars');bars.replaceChildren();
  r.items.forEach((p,index)=>{
    const el=document.createElement('div');el.className='alloc-row';
    const top=document.createElement('div');top.className='alloc-top';
    const info=document.createElement('div');info.className='alloc-pool';
    const indexEl=document.createElement('span');indexEl.className='alloc-index';indexEl.textContent=String(index+1).padStart(2,'0');
    const label=document.createElement('div');const strong=document.createElement('strong');strong.textContent=p.label;
    const small=document.createElement('small');small.textContent=M.CHAIN_NAMES[p.chain]+' · varsayımsal pay '+number(p.share*100)+'%';
    label.append(strong,small);info.append(indexEl,label);
    const side=document.createElement('div');side.className='alloc-value';
    const value=document.createElement('b');value.textContent=money(p.total);
    const per=document.createElement('span');per.textContent=(p.bps/100).toFixed(2).replace('.',',')+'%';side.append(value,per);
    top.append(info,side);
    const line=document.createElement('div');line.className='progress-track';
    const fill=document.createElement('div');fill.className='progress-fill';fill.style.width=(p.bps/100)+'%';line.append(fill);
    el.append(top,line);bars.append(el);
  });
  const cap=r.items.map(x=>x.bps).every(x=>x<=M.MAX_BPS)&&r.items.reduce((s,x)=>s+x.bps,0)===10000;
  $('result-caveat').textContent=(cap?'✓ Toplam %100; her havuz en fazla %35,01. ':'DİKKAT: Dağılım doğrulanamadı. ')+
    (state.mode==='example'?'Tüm rakamlar örnek veridir. ':'Son 96 saatlik ücret hızının önümüzdeki 47 saatte de sürmesi varsayılmıştır. ')+
    (dateAge()>6&&state.mode!=='example'?'Kaynak verisi güncel değil. ':'')+
    '14 aday havuz içinden karşılaştırılmıştır; ağlar arası işlem maliyetleri düşülmedi, kazanç garantisi yoktur.';
 }
 function renderMarket(){
  const tbody=$('market-rows');tbody.replaceChildren();
  if(!state.data){tbody.innerHTML='<tr><td colspan="5" class="table-loading">Güncel veriler kontrol ediliyor…</td></tr>';return;}
  let i;
  try{i=input()}catch{return;}
  const q=$('market-search').value.trim().toLowerCase();
  const pow=Number.isFinite(i.amount)&&i.amount>0?M.power(i.amount,i.months):10000;
  const rows=state.data.rows.filter(p=>(i.chain==='all'||p.chain===i.chain)&&(!q||p.label.toLowerCase().includes(q)||p.pool.toLowerCase().includes(q)||p.gauge.toLowerCase().includes(q)));
  for(const p of rows){p.sortRevenue=p.revenue;p.sortWeight=p.weight;p.sortScenario=p.weight>0?M.payout(p,pow*.3501).total:0;}
  const sort=$('market-sort').value;
  rows.sort((a,b)=>sort==='revenue'?b.sortRevenue-a.sortRevenue:sort==='weight'?b.sortWeight-a.sortWeight:b.sortScenario-a.sortScenario);
  const shown=rows.slice(0,state.shown);
  for(const p of shown){
    const tr=document.createElement('tr');
    const eligible=p.weight>=1000&&p.revenue>=10&&!p.partial;
    const display=p.weight>0&&p.revenue>0?money(p.sortScenario):'—';
    tr.innerHTML=`<td><span class="pair-name">${esc(p.label)}</span><span class="sub-address">${esc(M.CHAIN_NAMES[p.chain])} · ${esc(p.pool.slice(0,6))}…${esc(p.pool.slice(-4))}</span></td><td>${number(p.weight)}</td><td>${money(p.revenue)} <span class="sub-address">/ gün</span></td><td class="numeric-accent">${display}</td><td><span class="table-badge ${eligible?'okay':'muted'}">${eligible?'İncelenebilir':p.partial?'Kısmi veri':p.weight===0?'Güç 0':'Filtre dışı'}</span></td>`;
    tbody.append(tr);
  }
  if(!shown.length)tbody.innerHTML='<tr><td colspan="5" class="table-loading">Aranan havuz bulunamadı.</td></tr>';
  $('market-count').textContent=`${rows.length} havuz · ${shown.length} gösteriliyor`;
  $('more-markets').disabled=rows.length<=state.shown;
 }
 async function load(){
  if(state.loading)return;state.loading=true;$('refresh').disabled=true;notice('loading','Güncel gözlemler yükleniyor…');
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),14000);
  try{
   const response=await fetch(SOURCE+'?t='+Date.now(),{cache:'no-store',signal:controller.signal});
   if(!response.ok)throw Error('HTTP '+response.status);
   const data=M.normalizeFeed(await response.json());
   if(data.rows.length<3)throw Error('Yeterli doğrulanmış havuz yok.');
   state.mode='live';state.data=data;fillStats();compute();
  }catch(e){
   if(state.data){notice('warning','Yeni veri alınamadı. Önceki oturumun verisi gösteriliyor: '+e.message);}
   else{notice('error','Canlı veri alınamadı. Kaynak bağlantısını kontrol et veya açıkça etiketlenmiş örnek senaryoyu çalıştır.');$('result-empty').querySelector('p').textContent='Güncel veri kaynağına erişilemiyor. Örnek veriyle hesaplayıcıyı test edebilirsin.';}
  }finally{clearTimeout(timer);state.loading=false;$('refresh').disabled=false;renderMarket();}
 }
 function setDonation(){
  const cfg=window.AEROPREDICT_CONFIG||{};
  const addr=cfg.donationAddress;
  if(typeof addr!=='string'||!/^0x[\da-fA-F]{40}$/.test(addr))return;
  $('donate-label').textContent='Alıcı ağı: '+(cfg.donationNetwork||'Base')+' · Göndermeden önce ağı ve adresi doğrula.';
  $('donate-address').textContent=addr;
  $('donate-copy').disabled=false;$('donate-copy').textContent='Bağış adresini kopyala';
  $('donate-copy').addEventListener('click',async()=>{
    try{await navigator.clipboard.writeText(addr);$('donate-copy').textContent='Adres kopyalandı ✓';}
    catch{$('donate-copy').textContent='Tarayıcı kopyalamaya izin vermedi';}
  });
 }
 $('controls').addEventListener('submit',e=>{e.preventDefault();compute();});
 $('example').addEventListener('click',()=>{state.mode='example';state.data=makeExample();fillStats();compute();});
 $('refresh').addEventListener('click',load);
 $('market-search').addEventListener('input',()=>{state.shown=12;renderMarket();});
 $('market-sort').addEventListener('change',renderMarket);
 $('more-markets').addEventListener('click',()=>{state.shown+=25;renderMarket();});
 ['chain','duration','amount','count'].forEach(id=>$(id).addEventListener('change',()=>{state.shown=12;compute();}));
 $('copy-plan').addEventListener('click',async()=>{
  if(!state.result)return;
  const lines=['AeroPredict AI · '+(state.mode==='example'?'ÖRNEK':'TARİHSEL HIZ SENARYOSU'), '47 saat · Maksimum %35,01 / havuz',...state.result.items.map(p=>`${p.label} (${M.CHAIN_NAMES[p.chain]}): ${(p.bps/100).toFixed(2)}% · ${money(p.total)}`),`Toplam: ${money(state.result.total)}`,'Getiri garantisi değildir.'];
  try{await navigator.clipboard.writeText(lines.join('\n'));$('copy-plan').textContent='Kopyalandı ✓';setTimeout(()=>$('copy-plan').textContent='Dağılımı kopyala',2200);}catch{$('copy-plan').textContent='Panoya erişim yok';}
 });
 setDonation();load();
})();
