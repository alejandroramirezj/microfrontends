var v=Object.defineProperty;var b=(e,o,t)=>o in e?v(e,o,{enumerable:!0,configurable:!0,writable:!0,value:t}):e[o]=t;var l=(e,o,t)=>b(e,typeof o!="symbol"?o+"":o,t);var p="https://microfrontends-router.alejandroramirez.workers.dev",w=[p,"https://mfe-perretex.alejandroramirez.workers.dev","https://mfe-recetaspati.alejandroramirez.workers.dev","https://mfe-wally.alejandroramirez.workers.dev","https://mfe-clevergy-cards.alejandroramirez.workers.dev","https://mfe-alejandro-3d.alejandroramirez.workers.dev","https://mfe-clevergy-game.alejandroramirez.workers.dev","https://mfe-analytics.alejandroramirez.workers.dev","https://mfe-shrek.alejandroramirez.workers.dev","https://mfe-github-activity.alejandroramirez.workers.dev","http://localhost:8787","http://localhost:5173","http://localhost:5174","http://localhost:5175","http://localhost:5176","http://localhost:5177","http://localhost:5178"],x=new Set(["name","src","base-url","class","style","id"]);function k(e,o,t=p,n=w){let r,i;try{if(o)r=new URL(o),i=new URL(".",r);else if(e){let d=e.replace(/^\/+/,"").replace(/[^a-zA-Z0-9/_-]/g,"");r=new URL(`/${d}/widget.js`,t),i=new URL(`/${d}`,t)}else return null}catch{return null}return r.protocol!=="https:"&&r.hostname!=="localhost"||!(n.includes(r.origin)||r.origin===new URL(t).origin)?null:{moduleUrl:r.toString(),apiBaseUrl:i.toString().replace(/\/$/,"")}}var m=class extends HTMLElement{constructor(){super();l(this,"unmountFn",null);l(this,"loadToken",0);l(this,"observer",null);l(this,"lastSignature","");this.attachShadow({mode:"open"})}connectedCallback(){this.observer=new MutationObserver(()=>{this.computeSignature()!==this.lastSignature&&this.loadMicrofrontend()}),this.observer.observe(this,{attributes:!0}),this.loadMicrofrontend()}disconnectedCallback(){this.observer?.disconnect(),this.observer=null,this.cleanup()}extractProps(){let t={};for(let n of Array.from(this.attributes))x.has(n.name)||(t[n.name]=n.value);return t}computeSignature(){let t=this.getAttribute("name")||"",n=this.getAttribute("src")||"",r=this.getAttribute("base-url")||"",i=this.extractProps();return JSON.stringify({name:t,src:n,baseUrl:r,props:i})}cleanup(){if(this.loadToken++,this.unmountFn){try{this.unmountFn()}catch{}this.unmountFn=null}}async loadMicrofrontend(){let t=this.shadowRoot;if(!t)return;this.lastSignature=this.computeSignature(),this.cleanup();let n=this.loadToken,r=this.getAttribute("name"),i=this.getAttribute("src"),h=this.getAttribute("base-url")||p,d=this.extractProps(),c=k(r,i,h);if(!c){t.innerHTML='<div style="padding:16px;border-radius:20px;background:#fef2f2;color:#991b1b;font-family:system-ui,sans-serif;font-size:13px;border:1px solid #fecaca;">Origen de microfrontend no permitido o URL inv\xE1lida.</div>';return}t.innerHTML=`
      <style>
        :host {
          display: block;
          width: 100%;
          aspect-ratio: var(--mfe-aspect, 4 / 5);
          border-radius: var(--mfe-radius, 20px);
          overflow: hidden;
          isolation: isolate;
        }
        .mfe-mount {
          position: relative;
          display: flex;
          flex-direction: column;
          width: 100%;
          height: 100%;
          min-height: 100%;
        }
        .mfe-mount > * {
          flex: 1 1 auto;
          width: 100%;
          min-height: 100%;
        }
        .mfe-skeleton {
          flex: 1 1 auto; width: 100%; height: 100%;
          background: linear-gradient(90deg, #1a1a1a 25%, #262626 50%, #1a1a1a 75%);
          background-size: 200% 100%;
          animation: mfe-shimmer 1.4s ease-in-out infinite;
        }
        @keyframes mfe-shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
      </style>
      <div class="mfe-mount"><div class="mfe-skeleton"></div></div>
    `;let a=t.querySelector(".mfe-mount");if(a)try{let s=await import(c.moduleUrl);if(n!==this.loadToken)return;if(typeof s.mount!="function")throw new Error("El m\xF3dulo del microfrontend no exporta mount()");a.innerHTML="",this.unmountFn=s.mount(a,{apiBaseUrl:c.apiBaseUrl,shadowRoot:t,props:d})}catch(s){if(n!==this.loadToken)return;let g=s instanceof Error?s.message:String(s);a.innerHTML="";let u=document.createElement("div");u.style.cssText="padding:16px;border-radius:20px;background:#fef2f2;color:#991b1b;font-family:system-ui,sans-serif;font-size:13px;border:1px solid #fecaca;",u.textContent=`Error cargando microfrontend: ${g}`,a.appendChild(u)}}};function f(e="mfe-widget"){typeof window<"u"&&!customElements.get(e)&&customElements.define(e,m)}f("mfe-widget");
