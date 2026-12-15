var h=Object.defineProperty;var g=(t,o,e)=>o in t?h(t,o,{enumerable:!0,configurable:!0,writable:!0,value:e}):t[o]=e;var d=(t,o,e)=>g(t,typeof o!="symbol"?o+"":o,e);var u="https://microfrontends-router.alejandroramirez.workers.dev",x=[u,"https://mfe-perretex.alejandroramirez.workers.dev","http://localhost:8787","http://localhost:5173","http://localhost:5174"];function b(t,o,e=u,l=x){let n,s;try{if(o)n=new URL(o),s=new URL(".",n);else if(t){let r=t.replace(/^\/+/,"").replace(/[^a-zA-Z0-9/_-]/g,"");n=new URL(`/${r}/widget.js`,e),s=new URL(`/${r}`,e)}else return null}catch{return null}return n.protocol!=="https:"&&n.hostname!=="localhost"||!(l.includes(n.origin)||n.origin===new URL(e).origin)?null:{moduleUrl:n.toString(),apiBaseUrl:s.toString().replace(/\/$/,"")}}var c=class extends HTMLElement{constructor(){super();d(this,"unmountFn",null);d(this,"loadToken",0);this.attachShadow({mode:"open"})}connectedCallback(){this.loadMicrofrontend()}disconnectedCallback(){this.cleanup()}attributeChangedCallback(){this.isConnected&&this.loadMicrofrontend()}cleanup(){if(this.loadToken++,this.unmountFn){try{this.unmountFn()}catch{}this.unmountFn=null}}async loadMicrofrontend(){let e=this.shadowRoot;if(!e)return;this.cleanup();let l=this.loadToken,n=this.getAttribute("name"),s=this.getAttribute("src"),f=this.getAttribute("base-url")||u,r=b(n,s,f);if(!r){e.innerHTML='<div style="padding:16px;border-radius:20px;background:#fef2f2;color:#991b1b;font-family:system-ui,sans-serif;font-size:13px;border:1px solid #fecaca;">Origen de microfrontend no permitido o URL inv\xE1lida.</div>';return}e.innerHTML=`
      <style>
        :host { display: flex; flex-direction: column; width: 100%; height: 100%; contain: layout style; }
        .mfe-mount { flex: 1; display: flex; flex-direction: column; width: 100%; height: 100%; }
        .mfe-skeleton {
          flex: 1; width: 100%; height: 100%; min-height: 360px; border-radius: 24px;
          background: linear-gradient(90deg, #f4f4f5 25%, #e4e4e7 50%, #f4f4f5 75%);
          background-size: 200% 100%;
          animation: mfe-shimmer 1.4s ease-in-out infinite;
        }
        @keyframes mfe-shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
      </style>
      <div class="mfe-mount"><div class="mfe-skeleton"></div></div>
    `;let a=e.querySelector(".mfe-mount");if(a)try{let i=await import(r.moduleUrl);if(l!==this.loadToken)return;if(typeof i.mount!="function")throw new Error("El m\xF3dulo del microfrontend no exporta mount()");a.innerHTML="",this.unmountFn=i.mount(a,{apiBaseUrl:r.apiBaseUrl,shadowRoot:e})}catch(i){if(l!==this.loadToken)return;let p=i instanceof Error?i.message:String(i);a.innerHTML=`<div style="padding:16px;border-radius:20px;background:#fef2f2;color:#991b1b;font-family:system-ui,sans-serif;font-size:13px;border:1px solid #fecaca;">Error cargando microfrontend: ${p}</div>`}}};d(c,"observedAttributes",["name","src","base-url"]);function m(t="mfe-widget"){typeof window<"u"&&!customElements.get(t)&&customElements.define(t,c)}m("mfe-widget");
