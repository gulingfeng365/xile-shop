// Install once INSIDE original telecom RTC IIFE where rtc and api() exist.
// Never run for local NPC speech, accepted SDP alone, or remote-no-audio fallback.
let voicePulsePending=false, voicePulseNext=0, voicePulseObject=null, voiceLastIn=0,voiceLastOut=0;
async function billActiveAudio(){
 const active=rtc;
 if(!active?.id||active.pc?.connectionState!=='connected'||voicePulsePending||!Number.isSafeInteger(active.expectedVoiceCenti))return;
 if(voicePulseObject!==active){voicePulseNext=0;voicePulseObject=active;voiceLastIn=voiceLastOut=0;}
 if(Date.now()<voicePulseNext)return;
 voicePulsePending=true;
 try{
  const stats=await active.pc.getStats();
  if(rtc!==active||active.pc.connectionState!=='connected')return;
  let sent=0, received=0;
  stats.forEach(r=>{
   if((r.kind??r.mediaType)!=='audio')return;
   if(r.type==='outbound-rtp')sent+=r.packetsSent??0;
   if(r.type==='inbound-rtp')received+=r.packetsReceived??0;
  });
  if(sent<=voiceLastOut||received<=voiceLastIn)return;
  voiceLastOut=sent;voiceLastIn=received;
  const response=await fetch('/api/telecom/voice-connection',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({callId:active.id,expectedVoiceCenti:active.expectedVoiceCenti})});
  const result=await response.json();
  if(rtc!==active)return;
  if(result.error==='PREPAID_INSUFFICIENT'||result.error==='VOICE_RATE_CONFIRMATION_REQUIRED'){
   voicePulseNext=Infinity;
   // The original authorized call-end path saves a real end to the server,
   // then tears down RTC and its microphone tracks in the existing UI.
   await endCall('hangup');
   e.status.textContent=result.error==='PREPAID_INSUFFICIENT'?'话费余额不足，语音已结束。':'通话资费已变化，请重新确认后拨打。';
   return;
  }
  // Dark handler does not require polling. A new connection rechecks the policy.
  if(result.ok&&result.billingActive===false){voicePulseNext=Infinity;return;}
 }catch{}finally{
  if(voicePulseNext!==Infinity)voicePulseNext=Date.now()+6500;
  voicePulsePending=false;
 }
}
setInterval(()=>void billActiveAudio(),2000);
