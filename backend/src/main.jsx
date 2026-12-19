import React,{useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import '@fontsource-variable/host-grotesk'
import './style.css'
import {initial} from './profile'
import {Composer} from './Details'
import Admin from './Admin'
function Portfolio({data}){
 const [live,set]=useState(initial),[state,status]=useState('Checking storage…')
 useEffect(()=>{
   const api='/api/portfolio'
   fetch(api+'?health=1').then(r=>r.json()).then(v=>status(!v.storage?'Storage unavailable':v.ownerConfigured?'Storage connected':'Storage connected. Owner setup pending.')).catch(()=>status('API unavailable'))
   if(!data){
     fetch(api).then(r=>r.json()).then(v=>v.data&&set(v.data)).catch(()=>{})
     if(navigator.doNotTrack!=='1')fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},body:'{"action":"view"}'}).catch(()=>{})
   }
 },[data])
 const d=data||live
 return <main id="top" className={d.accent}><div className="wrap block" id="contact"><div><h2>{d.role}</h2><p>{d.summary}</p><p>{state}</p><a className="btn solid" href="/admin">Open admin</a></div>{state==='Storage connected'?<Composer mail=""/>:<p>Contact submissions stay disabled until owner sign-in is configured.</p>}</div></main>
}
createRoot(document.getElementById('root')).render(location.pathname.startsWith('/admin')?<Admin Portfolio={Portfolio}/>:<Portfolio/>)
