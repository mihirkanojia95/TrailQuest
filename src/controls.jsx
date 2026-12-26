import React,{useState,useEffect,useRef,useId} from 'react';
import {loadAirports,searchAirports} from './airports.js';
export function AirportField({label,value,onChange,airports}){
 const [query,setQuery]=useState(value),[show,setShow]=useState(false),[index,setIndex]=useState(null),[loading,setLoading]=useState(false),[failed,setFailed]=useState(false),[highlight,setHighlight]=useState(-1);
 const listId=useId(),blurTimer=useRef(null),changeRef=useRef(onChange);
 changeRef.current=onChange;
 useEffect(()=>{if(!show&&value)setQuery(value);else if(!show&&!value)setQuery('')},[value,show]);
 useEffect(()=>()=>clearTimeout(blurTimer.current),[]);
 const fallback=Object.entries(airports).map(([code,city])=>({code,city,name:'',country:'',scheduled:true,size:3}));
 const options=query.trim()?index?searchAirports(index,query):fallback.filter(a=>a.code.toLowerCase().includes(query.toLowerCase())||a.city.toLowerCase().includes(query.toLowerCase())):fallback.slice(0,8);
 const selected=index?.find(a=>a.code===value)||fallback.find(a=>a.code===value);
 const open=()=>{clearTimeout(blurTimer.current);setShow(true);if(index||loading)return;setLoading(true);setFailed(false);loadAirports().then(setIndex).catch(()=>setFailed(true)).finally(()=>setLoading(false))};
 const choose=a=>{clearTimeout(blurTimer.current);changeRef.current(a.code,a.city);setQuery(a.code);setShow(false);setHighlight(-1)};
 // Resolve a manually typed IATA code as soon as its directory entry is available.
 useEffect(()=>{
  if(!index||!show||!/^\s*[A-Za-z]{3}\s*$/.test(query))return;
  const found=index.find(a=>a.code===query.trim().toUpperCase());
  if(found)changeRef.current(found.code,found.city);
 },[index,query,show]);
 useEffect(()=>{if(show&&highlight>=0&&options[highlight])document.getElementById(listId+'-'+options[highlight].code)?.scrollIntoView({block:'nearest'})},[show,highlight,query,listId]);
 const exact=()=>options.find(a=>a.code===query.trim().toUpperCase());
 const blur=()=>{blurTimer.current=setTimeout(()=>{const found=exact();if(found)choose(found);else{setShow(false);setHighlight(-1);setQuery(value)}},130)};
 return <label className="airport-field">{label}<input required role="combobox" aria-label={label} aria-autocomplete="list" aria-expanded={show} aria-controls={listId} aria-activedescendant={show&&highlight>=0&&options[highlight]?listId+'-'+options[highlight].code:undefined} value={query} placeholder="Search city, country or airport code" autoComplete="off" onFocus={open} onBlur={blur} onChange={e=>{const v=e.target.value;setQuery(v);setHighlight(-1);setShow(true);if(!index&&!loading)open();const code=v.trim().toUpperCase();const known=index?.find(a=>a.code===code)||fallback.find(a=>a.code===code);if(/^[A-Z]{3}$/.test(code))onChange(code,known?.city);else onChange('')}} onKeyDown={e=>{
  if(e.key==='Escape'){setShow(false);setHighlight(-1);setQuery(value)}
  else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();open();setHighlight(i=>options.length?(i<0&&e.key==='ArrowUp'?options.length-1:(i+(e.key==='ArrowDown'?1:-1)+options.length)%options.length):-1)}
  else if(e.key==='Enter'&&show&&options.length){e.preventDefault();choose(options[highlight>=0?highlight:0])}
 }}/>{show&&<div id={listId} className="airport-options" role="listbox" aria-label={label+' suggestions'}>{options.map((a,i)=><button type="button" role="option" key={a.code} id={listId+'-'+a.code} aria-label={a.city+' '+a.code} aria-selected={i===highlight} className={i===highlight?'airport-highlight':''} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(a)}><span><b>{a.city}{a.country?', '+a.country:''}</b>{a.name&&<small>{a.name}{a.scheduled?'':' · scheduled service not listed'}</small>}</span><strong>{a.code}</strong></button>)}{loading&&<p className="airport-status">Loading worldwide airports…</p>}{!loading&&!options.length&&<p className="airport-status">{failed?'Directory unavailable. Type a three-letter IATA code.':'No matches. Try a city, country or three-letter IATA code.'}</p>}</div>}{value&&selected&&<small>{selected.city}</small>}</label>
}
export function Filters({kind,value,setValue,catalog,currency}){const update=(k,v)=>setValue(o=>({...o,[k]:v}));const airline=[...new Set(catalog.flights.flatMap(f=>[f.outbound.carrier,f.inbound.carrier]))];const amenities=[...new Set(catalog.hotels.flatMap(h=>h.amenities))];return <div className="filter-bar card"><div><span className="label">REFINE RESULTS</span><button className="text" onClick={()=>setValue({})}>Reset filters</button></div><label>{kind==='flight'?'Max fare / person':'Max nightly price'} ({currency})<input type="number" min="0" value={value.max||''} placeholder="Any price" onChange={e=>update("max",e.target.value)}/></label>{kind==='flight'?<><label>Airline<select value={value.airline||''} onChange={e=>update("airline",e.target.value)}><option value="">All airlines</option>{airline.map(a=><option key={a}>{a}</option>)}</select></label><label>Max total duration<select value={value.duration||''} onChange={e=>update("duration",e.target.value)}><option value="">Any duration</option>{[4,6,8,12,16,24,48].map(n=><option value={n} key={n}>{n} hours</option>)}</select></label><label className="toggle"><input type="checkbox" checked={!!value.stops} onChange={e=>update("stops",e.target.checked)}/> Nonstop only</label></>:<><label>Minimum rating<select value={value.rating||''} onChange={e=>update("rating",e.target.value)}><option value="">Any rating</option><option value="4">4.0+</option><option value="4.5">4.5+</option><option value="4.8">4.8+</option></select></label><label>Amenity<select value={value.amenity||''} onChange={e=>update("amenity",e.target.value)}><option value="">All amenities</option>{amenities.map(a=><option key={a}>{a}</option>)}</select></label></>}</div>}
export function AuthDialog({close,submit,available}){const [mode,setMode]=useState('login'),[name,setName]=useState(''),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[error,setError]=useState(''),[pending,setPending]=useState(false);const ref=useRef();useEffect(()=>{const previous=document.activeElement;ref.current?.focus();const onKey=e=>{if(e.key==='Escape')close();if(e.key==='Tab'){const nodes=[...ref.current.querySelectorAll('button:not(:disabled),input:not(:disabled)')];if(e.shiftKey&&document.activeElement===nodes[0]){e.preventDefault();nodes.at(-1)?.focus()}else if(!e.shiftKey&&document.activeElement===nodes.at(-1)){e.preventDefault();nodes[0]?.focus()}}};document.addEventListener('keydown',onKey);return()=>{document.removeEventListener('keydown',onKey);previous?.focus()}},[]);return <div className="overlay" onClick={close}><section ref={ref} tabIndex={-1} className="card dialog auth-dialog" role="dialog" aria-modal="true" aria-label="Account" onClick={e=>e.stopPropagation()}><div className="row"><div><span className="label">MY TRAILQUEST</span><h2>{mode==='login'?'Welcome back':'Create an account'}</h2></div><button className="close" aria-label="Close" onClick={close}>×</button></div><p>Save trip preferences to your account and revisit them anytime.</p>{available?<form onSubmit={async e=>{e.preventDefault();setPending(true);setError('');try{await submit(mode,{email,password,name})}catch(e){setError(e.message)}finally{setPending(false)}}}>{mode==='register'&&<label>Name<input required maxLength="60" autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label>}<label>Email<input required type="email" maxLength="254" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input required minLength={mode==='register'?12:1} maxLength="128" type="password" autoComplete={mode==='register'?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)}/></label>{error&&<p className="alert error" role="alert">{error}</p>}<button className="primary full" disabled={pending}>{pending?'Please wait…':mode==='login'?'Sign in':'Create account'}</button><button type="button" className="text full" onClick={()=>{setMode(mode==='login'?'register':'login');setError('')}}>{mode==='login'?'Create an account':'Already have an account? Sign in'}</button><small>Local demo accounts are temporary unless MongoDB is configured. Email verification and password recovery are not included.</small></form>:<p className="alert">Connect MongoDB to enable account access on this deployment. You can still use browser-local guest drafts.</p>}</section></div>}

// The authenticated name comes from the server session, never from browser storage.
export function AccountMenu({account,disabled,onSignOut}){
 const [open,setOpen]=useState(false),[signingOut,setSigningOut]=useState(false);
 const container=useRef(null),trigger=useRef(null);
 const name=account.name;
 const initials=name.trim().split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]).join('').toUpperCase();
 useEffect(()=>{
  if(!open)return;
  const outside=e=>{if(!container.current?.contains(e.target))setOpen(false)};
  const escape=e=>{if(e.key==='Escape'){setOpen(false);trigger.current?.focus()}};
  document.addEventListener('pointerdown',outside);
  document.addEventListener('keydown',escape);
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape)};
 },[open]);
 return <div ref={container} className="nav-account" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}>
  <button ref={trigger} type="button" className="pill nav-auth account-trigger" aria-expanded={open} aria-controls="account-panel" title={name} disabled={disabled||signingOut} onClick={()=>setOpen(value=>!value)}>
   <span className="account-avatar" aria-hidden="true">{initials}</span><span className="account-name">{name}</span>
   <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
  </button>
  <div id="account-panel" className="account-panel" hidden={!open}>
   <small>Signed in as</small><strong>{name}</strong>
   <a href="#saved" onClick={()=>setOpen(false)}>My trips</a>
   <button type="button" disabled={disabled||signingOut} onClick={async()=>{setSigningOut(true);try{await onSignOut()}finally{setSigningOut(false)}}}>{signingOut?'Signing out…':'Sign out'}</button>
  </div>
 </div>
}
