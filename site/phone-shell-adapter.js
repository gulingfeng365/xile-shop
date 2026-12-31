/* Small, in-memory helpers for the handset shell. Never retain notice content. */
(() => {
  'use strict';
  function eventKey(row){
    const value=row?.eventId??row?.id??row?.number;
    if(Number.isSafeInteger(value))return 'n:'+value;
    if(typeof value==='string'&&value.trim()&&value.length<=160)return 's:'+value.trim();
    return null;
  }
  function uniqueRows(rows){
    if(!Array.isArray(rows))return [];
    const seen=new Set();
    return rows.filter(row=>{
      const key=eventKey(row);
      if(!key)return true;
      if(seen.has(key))return false;
      seen.add(key);return true;
    });
  }
  function createTracker(limit=512){
    const seen=new Set();
    const capacity=Number.isSafeInteger(limit)&&limit>0?limit:512;
    return Object.freeze({
      ingest(source,rows){
        if(typeof source!=='string'||!source||!Array.isArray(rows))return [];
        const fresh=[];
        for(const row of rows){
          const rowKey=eventKey(row);
          if(!rowKey)continue;
          const key=source+':'+rowKey;
          if(seen.has(key))continue;
          seen.add(key);
          if(seen.size>capacity)seen.delete(seen.values().next().value);
          fresh.push(row);
        }
        return fresh;
      }
    });
  }
  function reconnectBlocker({busy=false,activeCall=false,draft=false,manual=false}={}){
    if(busy)return '正在处理上一次操作';
    if(activeCall)return '当前还在通话';
    if(draft)return '有未发送的短信';
    if(manual)return '有手动填写的号码';
    return '';
  }
  const api=Object.freeze({uniqueRows,createTracker,reconnectBlocker});
  if(typeof window==='object')window.XilePhoneShellAdapter=api;
  else if(typeof globalThis==='object')globalThis.XilePhoneShellAdapter=api;
})();
