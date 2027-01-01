'use strict';
// Store only bounded, validated game rows. The session's visible Riot ID stays in memory.
globalThis.MayhemHistory=function(data,storage){
  const MAX=100;
  const session=new Map();
  let key='',name='',rows=[],persist=false,status='offline',filter='',hero='';
  const path=()=> 'vn.matches.'+key;
  const num=v=>Number.isSafeInteger(v)&&v>=0&&v<1e9?v:0;
  const known=(o,id)=>typeof id==='string'&&/^\d+$/.test(id)&&Object.hasOwn(o,id);
  const valid=(list,o)=>Array.isArray(list)?list.filter(id=>known(o,id)).slice(0,6):[];
  function clean(row){
    if(!row||typeof row.id!=='string'||!/^\d{1,20}$/.test(row.id)||!known(data.champions,row.champion)||
       !Number.isSafeInteger(row.start)||row.start<1e12||row.start>=1e13)return null;
    const result=['win','loss','aborted'].includes(row.result)?row.result:'unknown';
    return {id:row.id,champion:row.champion,start:row.start,result,seconds:num(row.seconds),
      k:num(row.k),d:num(row.d),a:num(row.a),damage:num(row.damage),cs:num(row.cs),
      items:valid(row.items,data.items),augments:valid(row.augments,data.augments)};
  }
  function merge(source){
    const byId=new Map(rows.map(r=>[r.id,r]));
    if(Array.isArray(source))for(const input of source){
      const r=clean(input);
      if(!r)continue;
      const old=byId.get(r.id);
      if(old&&old.champion===r.champion){
        if(!r.augments.length)r.augments=old.augments;
        if(!r.items.length)r.items=old.items;
        if(r.result==='unknown'||old.result==='aborted')r.result=old.result;
      }
      byId.set(r.id,r);
    }
    rows=[...byId.values()].sort((a,b)=>b.start-a.start).slice(0,MAX);
    session.set(key,rows);
    if(session.size>5)session.delete(session.keys().next().value);
    if(persist)try{storage.setItem(path(),JSON.stringify(rows));}catch{persist=false;status='storage';}
  }
  function identify(id,display){
    if(typeof id!=='string'||!/^[a-f0-9]{64}$/.test(id))id='';
    const change=id!==key;
    if(!change&&name===display)return false;
    name=id?String(display||'').slice(0,80):'';
    if(!change)return true;
    key=id;filter='';hero='';rows=[];persist=false;
    status=key?'loading':'offline';
    if(id){
      let cached=null;
      try{cached=JSON.parse(storage.getItem(path()));}catch{}
      rows=session.get(key)||[];
      persist=Array.isArray(cached);
      if(persist)merge(cached);
    }
    return true;
  }
  function receive(msg){
    if(msg.type==='identity')return identify(msg.key,msg.name);
    if(msg.type==='historyState'){
      if(!['offline','playing','loading','unavailable'].includes(msg.status)||msg.status===status)return false;
      status=msg.status;return true;
    }
    if(msg.type==='historyGames'&&key&&msg.key===key){
      status='ok';merge(msg.games);return true;
    }
    return false;
  }
  function save(enabled){
    if(!key)return;
    if(enabled){persist=true;merge([]);}
    else{
      try{storage.removeItem(path());persist=false;}catch{status='storage';}
    }
  }
  function summarize(list){
    let k=0,d=0,a=0,win=0,loss=0,damage=0,time=0;
    for(const r of list){
      k+=r.k;d+=r.d;a+=r.a;damage+=r.damage;time+=r.seconds;
      win+=Number(r.result==='win');loss+=Number(r.result==='loss');
    }
    return {k,d,a,total:list.length,win,loss,damage,time,rate:win+loss?100*win/(win+loss):null,
      kda:list.length?(k+a)/Math.max(1,d):null};
  }
  function groups(list,by){
    const pairs=new Map();
    for(const row of list)for(const id of new Set(by(row))){
      if(!pairs.has(id))pairs.set(id,[]);
      pairs.get(id).push(row);
    }
    return [...pairs].map(([id,entries])=>({id,...summarize(entries)}))
      .sort((a,b)=>b.total-a.total||b.win-a.win);
  }
  function view(){
    const list=rows.filter(r=>(!filter||r.result===filter)&&(!hero||r.champion===hero));
    const played=list.filter(r=>r.result!=='aborted');
    return {name,status,persist,connected:!!key,filter,hero,rows:list,count:rows.length,
      stats:summarize(played),championIds:[...new Set(rows.map(r=>r.champion))],
      champions:groups(rows.filter(r=>r.result!=='aborted'),r=>[r.champion]),augs:groups(played,r=>r.augments)};
  }
  function choose(kind,value){
    if(kind==='hero')hero=known(data.champions,value)?value:'';
    if(kind==='result')filter=['win','loss','unknown','aborted'].includes(value)?value:'';
  }
  return {receive,save,view,choose};
};
