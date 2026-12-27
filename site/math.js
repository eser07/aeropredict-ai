/* AeroPredict AI scenario maths — standalone UMD, read-only, no wallet operations. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports) module.exports=api;
  else root.AeroMath=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const MAX_BPS=3501, BPS=10000, HOURS=47;
  const CHAIN_NAMES={base:'Base',ethereum:'Ethereum',optimism:'Optimism',arbitrum:'Arbitrum',ink:'Ink',robinhood:'Robinhood Chain',arc:'Arc'};
  function nonnegative(v){return typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;}
  function power(amount,months){
    if(typeof amount!=='number'||!Number.isFinite(amount)||amount<=0||amount>1e8)throw Error('Stake miktarı 0 ile 100 milyon arasında olmalı.');
    if(months!=='perpetual'&&(!Number.isInteger(months)||months<6||months>48))throw Error('Kalan süre 6–48 ay olmalı.');
    return amount*(months==='perpetual'?1:months/48);
  }
  function normalizeFeed(data){
    if(!data||data.status!=='live'||typeof data.checkedAt!=='string'||!Number.isFinite(Date.parse(data.checkedAt))||!Array.isArray(data.gauges))throw Error('Veri biçimi doğrulanamadı.');
    const seen=new Set();
    const rows=[];
    for(const g of data.gauges){
      if(!g||!CHAIN_NAMES[g.chain]||typeof g.pool!=='string'||!/^0x[\da-f]{40}$/i.test(g.pool)||typeof g.gauge!=='string'||!/^0x[\da-f]{40}$/i.test(g.gauge))continue;
      const key=g.chain+':'+g.gauge.toLowerCase();if(seen.has(key))continue;seen.add(key);
      const weight=nonnegative(g.weight),fees=nonnegative(g.feesUsdPerDay),incentives=nonnegative(g.incentivesUsdPerDay);
      if(weight===null||fees===null||incentives===null)continue;
      const label=(String(g.symbol0||'?').slice(0,18)+' / '+String(g.symbol1||'?').slice(0,18));
      rows.push({key,chain:g.chain,pool:g.pool,gauge:g.gauge,label,kind:String(g.kind||'').slice(0,20),weight,fees,incentives,revenue:fees+incentives,partial:g.partial===true,steady:g.steady&&typeof g.steady==='object'?g.steady:null,fees24h:nonnegative(g.fees24hUsdPerDay)});
    }
    return {checkedAt:data.checkedAt,windowHours:nonnegative(data.windowHours),rows};
  }
  function payout(p,allocatedPower,hours=HOURS){
    const share=allocatedPower/(p.weight+allocatedPower);
    if(!Number.isFinite(share)||share<0||share>1||!Number.isFinite(hours)||hours<=0)throw Error('Geçersiz matematik girdisi');
    const fee=p.fees*hours/24*share,inc=p.incentives*hours/24*share;
    return {fee,inc,total:fee+inc,share};
  }
  function eligible(rows,chain,minimumWeight=1000,minimumRevenue=10){
    return rows.filter(p=>(chain==='all'||p.chain===chain)&&!p.partial&&p.weight>=minimumWeight&&p.revenue>=minimumRevenue);
  }
  function splitFixed(pools,stakePower,maxBps=MAX_BPS){
    if(pools.length*maxBps<BPS)throw Error('Üst sınır için yeterli sayıda havuz yok.');
    const cap=stakePower*maxBps/BPS;
    const R=pools.map(p=>p.revenue*HOURS/24);
    let lo=0,hi=Math.max(...pools.map((p,i)=>R[i]/p.weight));
    for(let it=0;it<72;it++){
      const m=(lo+hi)/2;
      let sum=0;
      for(let i=0;i<pools.length;i++)sum+=Math.max(0,Math.min(cap,Math.sqrt(R[i]*pools[i].weight/m)-pools[i].weight));
      if(sum>stakePower)lo=m;else hi=m;
    }
    const xs=pools.map((p,i)=>Math.max(0,Math.min(cap,Math.sqrt(R[i]*p.weight/hi)-p.weight)));
    const bps=xs.map(x=>Math.min(maxBps,Math.floor(x/stakePower*BPS+1e-9)));
    let remain=BPS-bps.reduce((a,b)=>a+b,0);
    while(remain>0){
      let idx=-1,best=-Infinity;
      for(let i=0;i<pools.length;i++)if(bps[i]<maxBps){
        const prior=payout(pools[i],stakePower*bps[i]/BPS).total;
        const next=payout(pools[i],stakePower*(bps[i]+1)/BPS).total;
        if(next-prior>best){best=next-prior;idx=i;}
      }
      if(idx<0)throw Error('Tam dağılım hesaplanamadı.');
      bps[idx]++;remain--;
    }
    const items=pools.map((p,i)=>({...p,bps:bps[i],power:stakePower*bps[i]/BPS,...payout(p,stakePower*bps[i]/BPS)})).filter(p=>p.bps>0).sort((a,b)=>b.total-a.total||a.key.localeCompare(b.key));
    return {items,total:items.reduce((s,p)=>s+p.total,0),fees:items.reduce((s,p)=>s+p.fee,0),incentives:items.reduce((s,p)=>s+p.inc,0)};
  }
  function optimize(rows,stakePower,{chain='base',count=3,maxBps=MAX_BPS,minimumWeight=1000,minimumRevenue=10}={}){
    if(!Number.isFinite(stakePower)||stakePower<=0)throw Error('Geçersiz tahsis gücü.');
    if(!Number.isInteger(count)||count<3||count>5)throw Error('Havuz sayısı 3–5 arasında olmalı.');
    if(maxBps!==MAX_BPS)throw Error('Üst sınır %35,01 olarak sabittir.');
    const all=eligible(rows,chain,minimumWeight,minimumRevenue);
    if(all.length<3)throw Error('Yeterli uygun havuz yok. Farklı ağ seçebilir veya veri yenilenmesini bekleyebilirsin.');
    const seed=stakePower/3;
    const shortlist=all.map(p=>({...p,rank:payout(p,seed).total}))
      .sort((a,b)=>b.rank-a.rank||a.key.localeCompare(b.key)).slice(0,14);
    let best=null,iterations=0;
    const n=Math.min(count,shortlist.length);
    function choose(start,selection){
      if(selection.length===n){
        const result=splitFixed(selection,stakePower,maxBps);iterations++;
        if(!best||result.total>best.total+1e-8)best=result;
        return;
      }
      for(let i=start;i<=shortlist.length-(n-selection.length);i++)choose(i+1,[...selection,shortlist[i]]);
    }
    choose(0,[]);
    if(!best)throw Error('Geçerli dağılım bulunamadı.');
    return {...best,examined:all.length,shortlisted:shortlist.length,combinations:iterations,capBps:maxBps,stakePower};
  }
  return {MAX_BPS,BPS,HOURS,CHAIN_NAMES,power,normalizeFeed,payout,eligible,splitFixed,optimize};
});
