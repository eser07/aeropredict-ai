'use strict';
const assert=require('node:assert/strict');
const M=require('../site/math.js');
const fake=(i,fees,weight=10000,inc=0)=>({key:'base:'+i,chain:'base',label:'POOL '+i,fees,incentives:inc,revenue:fees+inc,weight,partial:false});
const rows=[fake(1,500),fake(2,400,8000,100),fake(3,350),fake(4,300),fake(5,250),fake(6,220)];
assert.equal(M.power(10000,48),10000);
assert.equal(M.power(10000,24),5000);
assert.equal(M.power(10000,'perpetual'),10000);
assert.throws(()=>M.power(-1,48));
assert.throws(()=>M.power(10000,5));
const p=M.payout(fake(1,100,10000),10000,24);
assert(Math.abs(p.total-50)<1e-8);
assert.equal(p.share,.5);
for(const count of [3,4,5]){
 const res=M.optimize(rows,10000,{count});
 assert.equal(res.items.reduce((s,x)=>s+x.bps,0),10000);
 assert(res.items.length>=3&&res.items.length<=count);
 assert(res.items.every(x=>x.bps<=3501&&x.bps>0));
 assert(Math.abs(res.items.reduce((s,x)=>s+x.total,0)-res.total)<1e-8);
 assert(res.combinations>0);
}
assert.throws(()=>M.optimize(rows,10000,{count:2}));
assert.throws(()=>M.optimize(rows,10000,{maxBps:4000}));
assert.throws(()=>M.optimize(rows.slice(0,2),10000));
assert.equal(M.eligible([...rows,{...fake(7,10000,0)}],'base').length,6);
const doc={status:'live',checkedAt:'2026-12-27T10:00:00Z',windowHours:96,gauges:[
 {chain:'base',pool:'0x'+'1'.repeat(40),gauge:'0x'+'2'.repeat(40),weight:1000,feesUsdPerDay:100,incentivesUsdPerDay:12,partial:false,symbol0:'AERO',symbol1:'USDC'},
 {chain:'base',pool:'0x'+'1'.repeat(40),gauge:'0x'+'2'.repeat(40),weight:1000,feesUsdPerDay:100,incentivesUsdPerDay:12}
]};
assert.equal(M.normalizeFeed(doc).rows.length,1);
assert.throws(()=>M.normalizeFeed({status:'live',checkedAt:'no',gauges:[]}));
const pool=fake(1,200,10000);
const alone=M.payout(pool,10000).total;
assert(alone>0 && alone<pool.revenue*47/24, 'Own allocation must dilute the illustrative reward');
console.log('AEROPREDICT V2 MATH: PASS (stake, cap, 3/4/5 pools, self-dilution, feed checks)');
