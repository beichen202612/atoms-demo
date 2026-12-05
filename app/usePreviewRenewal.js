'use client';
import {useEffect,useRef,useState} from 'react';

export default function usePreviewRenewal(url,startedAt,renew,busy){
  const [expired,setExpired]=useState(false);
  const callback=useRef(renew);
  const attempt=useRef({url:null,at:0});
  callback.current=renew;
  useEffect(()=>{
    const start=new Date(startedAt).getTime();
    if(!url||!startedAt||!Number.isFinite(start)){setExpired(false);return;}
    const due=start+9*60*1000+2000;
    const hideAt=start+9.75*60*1000;
    let timer,active=true,running=false;
    async function check(){
      clearTimeout(timer);
      const now=Date.now();
      const renewAt=Math.max(due,attempt.current.url===url?attempt.current.at+30000:0);
      setExpired(now>=hideAt);
      if(now>=renewAt&&!busy&&!running&&document.visibilityState==='visible'){
        running=true;
        attempt.current={url,at:now};
        try{await callback.current()}finally{running=false}
        if(active)timer=setTimeout(check,30000);
      }else if(active){
        timer=setTimeout(check,now<renewAt?renewAt-now:1000);
      }
    }
    check();
    document.addEventListener('visibilitychange',check);
    return ()=>{active=false;clearTimeout(timer);document.removeEventListener('visibilitychange',check)};
  },[url,startedAt,busy]);
  return expired;
}
