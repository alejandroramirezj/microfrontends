var g=Object.defineProperty;var v=(e,o,t)=>o in e?g(e,o,{enumerable:!0,configurable:!0,writable:!0,value:t}):e[o]=t;var a=(e,o,t)=>v(e,typeof o!="symbol"?o+"":o,t);var f="https://microfrontends-router.alejandroramirez.workers.dev",b=[f,"https://mfe-perretex.alejandroramirez.workers.dev","https://mfe-recetaspati.alejandroramirez.workers.dev","http://localhost:8787","http://localhost:5173","http://localhost:5174","http://localhost:5175"],w=new Set(["name","src","base-url","class","style","id"]);function x(e,o,t=f,n=b){let r,i;try{if(o)r=new URL(o),i=new URL(".",r);else if(e){let l=e.replace(/^\/+/,"").replace(/[^a-zA-Z0-9/_-]/g,"");r=new URL(`/${l}/widget.js`,t),i=new URL(`/${l}`,t)}else return null}catch{return null}return r.protocol!=="https:"&&r.hostname!=="localhost"||!(n.includes(r.origin)||r.origin===new URL(t).origin)?null:{moduleUrl:r.toString(),apiBaseUrl:i.toString().replace(/\/$/,"")}}var d=class extends HTMLElement{constructor(){super();a(this,"unmountFn",null);a(this,"loadToken",0);a(this,"observer",null);a(this,"lastSignature","");this.attachShadow({mode:"open"})}connectedCallback(){this.observer=new MutationObserver(()=>{this.computeSignature()!==this.lastSignature&&this.loadMicrofrontend()}),this.observer.observe(this,{attributes:!0}),this.loadMicrofrontend()}disconnectedCallback(){this.observer?.disconnect(),this.observer=null,this.cleanup()}extractProps(){let t={};for(let n of Array.from(this.attributes))w.has(n.name)||(t[n.name]=n.value);return t}computeSignature(){let t=this.getAttribute("name")||"",n=this.getAttribute("src")||"",r=this.getAttribute("base-url")||"",i=this.extractProps();return JSON.stringify({name:t,src:n,baseUrl:r,props:i})}cleanup(){if(this.loadToken++,this.unmountFn){try{this.unmountFn()}catch{}this.unmountFn=null}}async loadMicrofrontend(){let t=this.shadowRoot;if(!t)return;this.lastSignature=this.computeSignature(),this.cleanup();let n=this.loadToken,r=this.getAttribute("name"),i=this.getAttribute("src"),p=this.getAttribute("base-url")||f,l=this.extractProps(),u=x(r,i,p);if(!u){t.innerHTML='<div style="padding:16px;border-radius:20px;background:#fef2f2;color:#991b1b;font-family:system-ui,sans-serif;font-size:13px;border:1px solid #fecaca;">Origen de microfrontend no permitido o URL inv\xE1lida.</div>';return}t.innerHTML=`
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
    `;let c=t.querySelector(".mfe-mount");if(c)try{let s=await import(u.moduleUrl);if(n!==this.loadToken)return;if(typeof s.mount!="function")throw new Error("El m\xF3dulo del microfrontend no exporta mount()");c.innerHTML="",this.unmountFn=s.mount(c,{apiBaseUrl:u.apiBaseUrl,shadowRoot:t,props:l})}catch(s){if(n!==this.loadToken)return;let h=s instanceof Error?s.message:String(s);c.innerHTML=`<div style="padding:16px;border-radius:20px;background:#fef2f2;color:#991b1b;font-family:system-ui,sans-serif;font-size:13px;border:1px solid #fecaca;">Error cargando microfrontend: ${h}</div>`}}};function m(e="mfe-widget"){typeof window<"u"&&!customElements.get(e)&&customElements.define(e,d)}m("mfe-widget");
