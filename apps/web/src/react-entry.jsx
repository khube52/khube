import React, {useEffect,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {randomScrambleForEvent} from 'cubing/scramble';
import {mount} from './app.ts';
import './styles.css';
function App(){const ref=useRef(null);useEffect(()=>{let cleanup;let cancelled=false;mount(ref.current,async()=>(await randomScrambleForEvent('333')).toString()).then(fn=>{if(cancelled)fn();else cleanup=fn;}).catch(e=>{if(ref.current)ref.current.textContent=String(e);});return()=>{cancelled=true;cleanup?.();};},[]);return <div ref={ref}/>;}
createRoot(document.getElementById('app')).render(<App/>);
