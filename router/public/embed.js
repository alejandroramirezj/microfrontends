var b=Object.defineProperty;var v=(t,o,e)=>o in t?b(t,o,{enumerable:!0,configurable:!0,writable:!0,value:e}):t[o]=e;var l=(t,o,e)=>v(t,typeof o!="symbol"?o+"":o,e);var u="https://microfrontends-router.alejandroramirez.workers.dev",w=[u,"https://mfe-perretex.alejandroramirez.workers.dev","https://mfe-recetaspati.alejandroramirez.workers.dev","https://mfe-wally.alejandroramirez.workers.dev","https://mfe-clevergy-cards.alejandroramirez.workers.dev","https://mfe-alejandro-3d.alejandroramirez.workers.dev","https://mfe-clevergy-game.alejandroramirez.workers.dev","https://mfe-analytics.alejandroramirez.workers.dev","https://mfe-shrek.alejandroramirez.workers.dev","https://mfe-github-activity.alejandroramirez.workers.dev","https://mfe-strava.alejandroramirez.workers.dev","https://mfe-clevergy-carnets.alejandroramirez.workers.dev","https://mfe-profile.alejandroramirez.workers.dev","https://mfe-ask.alejandroramirez.workers.dev","https://mfe-recetaspati-ask.alejandroramirez.workers.dev","https://mfe-alps2alps-ask.alejandroramirez.workers.dev","https://mfe-site-preview.alejandroramirez.workers.dev","http://localhost:8787","http://localhost:5173","http://localhost:5174","http://localhost:5175","http://localhost:5176","http://localhost:5177","http://localhost:5178"],k=new Set(["name","src","base-url","class","style","id","theme"]);function x(t,o,e=u,s=w){let r,a;try{if(o)r=new URL(o),a=new URL(".",r);else if(t){let f=t.replace(/^\/+/,"").replace(/[^a-zA-Z0-9/_-]/g,"");r=new URL(`/${f}/widget.js`,e),a=new URL(`/${f}`,e)}else return null}catch{return null}return r.protocol!=="https:"&&r.hostname!=="localhost"||!(s.includes(r.origin)||r.origin===new URL(e).origin)?null:{moduleUrl:r.toString(),apiBaseUrl:a.toString().replace(/\/$/,"")}}var c=class extends HTMLElement{constructor(){super();l(this,"unmountFn",null);l(this,"loadToken",0);l(this,"observer",null);l(this,"lastSignature","");this.shadowRoot||this.attachShadow({mode:"open"})}connectedCallback(){this.observer?.disconnect(),this.observer=new MutationObserver(()=>{this.computeSignature()!==this.lastSignature&&this.loadMicrofrontend()}),this.observer.observe(this,{attributes:!0}),this.loadMicrofrontend()}disconnectedCallback(){this.observer?.disconnect(),this.observer=null,this.cleanup()}extractProps(){let e={};for(let s of Array.from(this.attributes))k.has(s.name)||(e[s.name]=s.value);return e}computeSignature(){let e=this.getAttribute("name")||"",s=this.getAttribute("src")||"",r=this.getAttribute("base-url")||"",a=this.extractProps();return JSON.stringify({name:e,src:s,baseUrl:r,props:a})}cleanup(){if(this.loadToken++,this.unmountFn){try{this.unmountFn()}catch{}this.unmountFn=null}}async loadMicrofrontend(){let e=this.shadowRoot;if(!e)return;this.lastSignature=this.computeSignature(),this.cleanup();let s=this.loadToken,r=this.getAttribute("name"),a=this.getAttribute("src"),h=this.getAttribute("base-url")||u,f=this.extractProps(),d=x(r,a,h);if(!d){e.innerHTML='<div style="padding:16px;border-radius:20px;background:#fef2f2;color:#991b1b;font-family:system-ui,sans-serif;font-size:13px;border:1px solid #fecaca;">Microfrontend origin not allowed or invalid URL.</div>';return}e.innerHTML=`
      <style>
        :host {
          display: block;
          width: 100%;
          aspect-ratio: var(--mfe-aspect, 4 / 5);
          border-radius: var(--mfe-radius, 20px);
          overflow: hidden;
          isolation: isolate;
        }
        :host([theme="dark"]) {
          --mfe-surface: #141414;
          --mfe-surface-stage: radial-gradient(circle at 50% 45%, #242424 0%, #101010 100%);
          --mfe-surface-subtle: rgba(255, 255, 255, 0.07);
          --mfe-scrim: linear-gradient(to top, rgba(16, 16, 16, 0.96) 0%, rgba(16, 16, 16, 0.55) 55%, transparent 100%);
          --mfe-fg: #ffffff;
          --mfe-fg-muted: rgba(255, 255, 255, 0.55);
          --mfe-border: rgba(255, 255, 255, 0.1);
          --mfe-btn-bg: #ffffff;
          --mfe-btn-fg: #000000;
          --mfe-shadow: 0 16px 32px rgba(0, 0, 0, 0.65);
          --mfe-gh-0: #1f242c;
          --mfe-gh-1: #0e4429;
          --mfe-gh-2: #006d32;
          --mfe-gh-3: #26a641;
          --mfe-gh-4: #39d353;
        }
        :host([theme="light"]) {
          --mfe-surface: #ffffff;
          --mfe-surface-stage: radial-gradient(circle at 50% 45%, #ffffff 0%, #f1f2f5 100%);
          --mfe-surface-subtle: rgba(9, 9, 11, 0.06);
          --mfe-scrim: linear-gradient(to top, rgba(255, 255, 255, 0.96) 0%, rgba(255, 255, 255, 0.65) 55%, transparent 100%);
          --mfe-fg: #09090b;
          --mfe-fg-muted: rgba(9, 9, 11, 0.55);
          --mfe-border: rgba(9, 9, 11, 0.08);
          --mfe-btn-bg: #18181b;
          --mfe-btn-fg: #ffffff;
          --mfe-shadow: 0 14px 28px rgba(15, 23, 42, 0.16);
          --mfe-gh-0: #ebedf0;
          --mfe-gh-1: #9be9a8;
          --mfe-gh-2: #40c463;
          --mfe-gh-3: #30a14e;
          --mfe-gh-4: #216e39;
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
          background: var(--mfe-surface, #1a1a1a);
          opacity: 0.7;
          animation: mfe-shimmer 1.4s ease-in-out infinite;
        }
        @keyframes mfe-shimmer {
          0%, 100% { opacity: 0.55; }
          50% { opacity: 0.9; }
        }
      </style>
      <div class="mfe-mount"><div class="mfe-skeleton"></div></div>
    `;let i=e.querySelector(".mfe-mount");if(i)try{let n=await import(d.moduleUrl);if(s!==this.loadToken)return;if(typeof n.mount!="function")throw new Error("Microfrontend module does not export mount()");i.innerHTML="",this.unmountFn=n.mount(i,{apiBaseUrl:d.apiBaseUrl,shadowRoot:e,props:f})}catch(n){if(s!==this.loadToken)return;let g=n instanceof Error?n.message:String(n);i.innerHTML="";let m=document.createElement("div");m.style.cssText="padding:16px;border-radius:20px;background:#fef2f2;color:#991b1b;font-family:system-ui,sans-serif;font-size:13px;border:1px solid #fecaca;",m.textContent=`Error loading microfrontend: ${g}`,i.appendChild(m)}}};function p(t="mfe-widget"){typeof window<"u"&&!customElements.get(t)&&customElements.define(t,c)}p("mfe-widget");
