'use client'
import {memo,useEffect,useRef,useState} from 'react'
import type {GameState} from '../shared/types'

const Board = memo(function Board({g,selected,select,low,still,offset}:{
 g:GameState;selected:number;select:(n:number)=>void;low:boolean;still:boolean;offset:number
}){
 const frame=useRef<HTMLIFrameElement>(null)
 const [loads,ready]=useState(0)
 useEffect(()=>{
   function pick(e:MessageEvent){
     if(e.source===frame.current?.contentWindow && e.origin===location.origin && e.data?.kind==='plot' &&
        Number.isInteger(e.data.tile)&&e.data.tile>=0&&e.data.tile<40)select(e.data.tile)
   }
   window.addEventListener('message',pick)
   return ()=>window.removeEventListener('message',pick)
 },[select])
 useEffect(()=>{
   const {players,properties,origin,phase,diceResult,currentPlayerId,at,revision}=g
   frame.current?.contentWindow?.postMessage({kind:'match',players,properties,origin,phase,diceResult,currentPlayerId,at,revision,selected,low,still,offset},location.origin)
 },[loads,g,selected,low,still,offset])
  return <iframe ref={frame} title="UGE City game board" className="w-full h-full border-0" src="/city.html" onLoad={()=>ready(n=>n+1)} />
})

export default Board
