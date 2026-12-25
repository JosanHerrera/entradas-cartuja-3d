// Estilo de los paneles de la web (tarjetas de cristal oscuro, botones, entradas)
// Todo el aspecto vive aquí para que main.js solo cuente qué se muestra.
const CSS = `
:root{
  --pal-fondo:linear-gradient(160deg,rgba(30,40,100,.88),rgba(11,15,42,.90));
  --pal-borde:rgba(140,160,255,.22);
  --pal-texto:#fff;
  --pal-suave:#b4bfee;
  --pal-ambar:#ffb21e;
  --pal-ambar-2:#ff9a1f;
  --pal-ok:#2ecc71;
}
.pnl{
  box-sizing:border-box;
  background:var(--pal-fondo);
  -webkit-backdrop-filter:blur(14px) saturate(140%);
  backdrop-filter:blur(14px) saturate(140%);
  border:1px solid var(--pal-borde);
  border-radius:20px;
  box-shadow:0 12px 40px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.05);
  color:var(--pal-texto);
  font:13.5px/1.5 "Public Sans",Inter,"Segoe UI",system-ui,-apple-system,sans-serif;
  padding:14px 16px;
  font-variant-numeric:tabular-nums;
}
.pnl b{font-weight:650}
.pnl small{color:var(--pal-suave);font-size:11.5px}
.pnl a{color:#8fd0ff}
.pnl hr{border:0;border-top:1px solid var(--pal-borde);margin:10px 0}
.pnl .t{font-size:11px;letter-spacing:.09em;text-transform:uppercase;color:var(--pal-suave);margin:0 0 8px;font-weight:600}

/* botones */
.btn{
  appearance:none;border:0;cursor:pointer;font:inherit;font-weight:650;
  border-radius:10px;padding:10px 14px;transition:transform .12s,filter .12s,background .12s;
}
.btn:active{transform:translateY(1px)}
.btn-main{
  width:100%;color:#1a1204;
  background:linear-gradient(180deg,var(--pal-ambar),var(--pal-ambar-2));
  box-shadow:0 6px 18px rgba(255,150,30,.28);
}
.btn-main:hover{filter:brightness(1.07)}
.btn-main:disabled{filter:grayscale(.6) brightness(.7);cursor:default}
.btn-suave{background:rgba(255,255,255,.08);color:var(--pal-texto);border:1px solid var(--pal-borde)}
.btn-suave:hover{background:rgba(255,255,255,.14)}
.enlace{background:none;border:0;color:var(--pal-suave);cursor:pointer;font:inherit;font-size:12px;
  text-decoration:underline;text-underline-offset:3px;padding:6px 0 0}
.enlace:hover{color:#fff}

/* píldoras superiores (volver, ver desde aquí) */
.pill{cursor:pointer;border-radius:999px;padding:9px 18px;font-weight:600;white-space:nowrap;
  transition:background .12s,transform .12s}
.pill:hover{background:rgba(24,34,62,.9)}

/* selector de evento */
.pnl select{
  appearance:none;-webkit-appearance:none;background:rgba(255,255,255,.07);color:var(--pal-texto);
  border:1px solid var(--pal-borde);border-radius:10px;padding:8px 32px 8px 12px;font:inherit;font-weight:600;cursor:pointer;
  background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%239fb0cf' stroke-width='2'/%3E%3C/svg%3E");
  background-repeat:no-repeat;background-position:right 11px center;
}
.pnl select option{background:#0b1226;color:#fff}

/* leyenda */
.ley-zonas{display:grid;grid-template-columns:1fr 1fr;gap:6px 18px;margin-bottom:2px}
.ley-zonas span,.ley-estados span{display:flex;align-items:center;gap:8px;white-space:nowrap}
.punto{width:10px;height:10px;border-radius:3px;display:inline-block;flex:none}
.ley-estados{display:flex;flex-wrap:wrap;gap:6px 14px}
.ley-ayuda{display:grid;gap:3px;color:var(--pal-suave);font-size:12px}
.ley-ayuda div::before{content:"";display:inline-block;width:5px;height:5px;border-radius:50%;background:var(--pal-ambar);margin-right:8px;vertical-align:middle}

/* tarjeta de selección / reserva */
.cesta-cab{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px}
.cesta-cab .n{font-size:12px;color:var(--pal-suave);display:flex;align-items:center;gap:8px}
#carrito-pnl .cesta-cab{cursor:pointer;align-items:center}
.cesta-chev{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:50%;background:rgba(255,255,255,.12);color:#fff;font-style:normal;font-size:14px;transition:transform .2s}
#carrito-pnl.plegado .cesta-chev{transform:rotate(180deg)}
#carrito-pnl.plegado .pasos,#carrito-pnl.plegado .cesta-lista,#carrito-pnl.plegado .nota,#carrito-pnl.plegado .fila-enlace{display:none}
.lin{display:flex;justify-content:space-between;gap:14px;padding:7px 0;border-top:1px solid var(--pal-borde)}
.lin:first-of-type{border-top:0}
.lin .d{color:var(--pal-texto)}
.lin .d small{display:block}
.lin .p{font-weight:650;white-space:nowrap}
.total{display:flex;justify-content:space-between;align-items:baseline;font-size:17px;font-weight:700;
  margin:10px 0 12px;padding-top:10px;border-top:1px dashed var(--pal-borde)}
.crono{display:flex;align-items:center;justify-content:space-between;margin:2px 0 10px;
  padding:9px 12px;border-radius:12px;background:rgba(255,176,32,.1);border:1px solid rgba(255,176,32,.35)}
.crono b{font-size:20px;color:var(--pal-ambar);letter-spacing:.02em}
.campo{width:100%;box-sizing:border-box;margin:0 0 10px;padding:11px 12px;border-radius:10px;font:inherit;
  color:var(--pal-texto);background:rgba(255,255,255,.07);border:1px solid var(--pal-borde);outline:0}
.campo:focus{border-color:var(--pal-ambar);box-shadow:0 0 0 3px rgba(255,176,32,.18)}
.campo::placeholder{color:#7f90b0}
.nota{margin-top:8px;text-align:center;display:block}

/* panel de sector y tooltip */
.sec-titulo{font-size:16px;font-weight:700;margin-bottom:2px}
.sec-sub{color:var(--pal-suave);margin-bottom:8px}
.sec-fila{display:flex;justify-content:space-between;gap:16px;padding:3px 0}
.sec-fila b{color:#fff}
.barra{height:5px;border-radius:5px;background:rgba(255,255,255,.1);overflow:hidden;margin:4px 0 8px}
.barra i{display:block;height:100%;background:linear-gradient(90deg,var(--pal-ok),#7ee7a8)}
.tip{padding:9px 12px;border-radius:12px}

/* pantalla de entradas compradas */
.ent-fondo{background:radial-gradient(1200px 600px at 50% -10%,#14234a 0%,#060a16 60%)!important;backdrop-filter:blur(8px)}
.ent-cab h2{font-size:26px;margin:36px 0 6px}
.ent-cab p{color:var(--pal-suave);margin:0 0 22px}
.entrada{display:flex;flex-direction:column;width:250px;border-radius:18px;overflow:hidden;
  background:linear-gradient(180deg,#121c38,#0b1226);border:1px solid var(--pal-borde);
  box-shadow:0 14px 40px rgba(0,0,0,.5)}
.entrada .top{padding:14px 16px;background:linear-gradient(135deg,#ffb020,#ff6a3d);color:#1a0c02}
.entrada .top b{font-size:15px;display:block}
.entrada .top span{font-size:12px;opacity:.85}
.entrada .cuerpo{padding:14px 16px;display:grid;gap:4px}
.entrada .cuerpo .fila{display:flex;justify-content:space-between}
.entrada .cuerpo .fila span{color:var(--pal-suave)}.entrada .cuerpo .fila b{white-space:nowrap}
.entrada .corte{position:relative;border-top:2px dashed rgba(150,185,255,.28);margin:0 14px}
.entrada .corte::before,.entrada .corte::after{content:"";position:absolute;top:-10px;width:18px;height:18px;border-radius:50%;background:#060a16}
.entrada .corte::before{left:-23px}.entrada .corte::after{right:-23px}
.entrada .qr{padding:16px;text-align:center}
.entrada .qr img{background:#fff;padding:8px;border-radius:12px}
.entrada .qr a.d{display:block;margin-top:10px;font-size:12px;color:var(--pal-ambar);text-decoration:none}.entrada .qr a.d:hover{text-decoration:underline}
.ent-lista{display:flex;flex-wrap:wrap;gap:20px;margin:18px 0}.ent-fondo{overflow:auto;padding:36px max(20px,6vw)!important;box-sizing:border-box}

/* ===== rediseño Palco: cabecera, leyenda compacta, sector con color, pasos ===== */
#aviso{background:linear-gradient(90deg,#0f1433,#1b2570,#0f1433)!important;color:#dfe5ff;font:600 12.5px/1 "Public Sans",system-ui,sans-serif!important;
  padding:9px 12px!important;border-bottom:1px solid rgba(255,178,30,.35)}
#aviso::before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;background:#ffb21e;margin-right:9px;vertical-align:1px}
.pnl select{font-weight:650;width:240px}
.sel-evento{padding:6px!important;border-radius:999px!important}
.sel-evento select{border-radius:999px;padding:9px 38px 9px 16px;background-color:rgba(255,178,30,.12);border-color:rgba(255,178,30,.5)}

.ley{padding:0!important;overflow:hidden;width:262px}
.ley-cab{display:flex;align-items:center;justify-content:space-between;width:100%;box-sizing:border-box;
  background:linear-gradient(90deg,rgba(255,178,30,.16),transparent);border:0;color:#fff;font:700 13.5px "Public Sans",system-ui,sans-serif;
  padding:11px 14px;cursor:pointer;text-align:left}
.ley-cab span{display:flex;align-items:center;gap:9px}
.ley-cab span::before{content:"";width:8px;height:8px;border-radius:50%;background:#ffb21e;box-shadow:0 0 10px #ffb21e}
.ley-cab i{font-style:normal;color:var(--pal-suave);transition:transform .2s}
.ley.cerrada .ley-cab i{transform:rotate(180deg)}
.ley-cuerpo{padding:4px 14px 14px;display:grid;gap:10px}
.ley-zonas{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.chip-z{display:flex;align-items:center;gap:7px;padding:6px 10px;border-radius:999px;font-weight:600;font-size:12.5px;white-space:nowrap;
  background:color-mix(in srgb,var(--c) 22%,transparent);border:1px solid color-mix(in srgb,var(--c) 60%,transparent)}
.chip-z i{width:9px;height:9px;border-radius:50%;background:var(--c);box-shadow:0 0 8px var(--c)}
.ley-estados{display:flex;flex-wrap:wrap;gap:5px 12px;font-size:12px;color:var(--pal-suave)}
.ley-estados span{display:flex;align-items:center;gap:6px}
.ley-estados .punto{width:8px;height:8px;border-radius:50%}
.ley-ayuda{font-size:11.5px;gap:4px}
.ley-pie{font-size:11px;color:#8f9bd6;margin:0}

.sec-cab{display:flex;align-items:center;gap:12px;margin:-14px -16px 10px;padding:12px 16px;border-radius:20px 20px 0 0;
  background:linear-gradient(90deg,color-mix(in srgb,var(--c) 45%,transparent),transparent 85%);border-bottom:1px solid var(--pal-borde)}
.sec-ins{width:38px;height:38px;border-radius:12px;background:var(--c);display:grid;place-items:center;font-weight:800;font-size:12px;
  box-shadow:0 0 18px color-mix(in srgb,var(--c) 70%,transparent);flex:none}
.sec-titulo{font-size:17px!important}
.sec-precio{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-top:6px}
.sec-precio span{color:var(--pal-suave);font-size:12px}
.sec-precio b{font-size:22px;color:#ffb21e}

.pasos{display:flex;align-items:center;gap:6px;margin:0 0 12px;font-size:11.5px;color:#8f9bd6;font-weight:600}
.pasos span{display:flex;align-items:center;gap:6px}
.pasos span::before{content:attr(data-n);width:19px;height:19px;border-radius:50%;display:grid;place-items:center;
  background:rgba(255,255,255,.1);font-size:11px}
.pasos .on{color:#fff}.pasos .on::before{background:#ffb21e;color:#1a1204}
.pasos .hecho::before{content:"✓";background:#2ecc71;color:#06220f}
.pasos hr{flex:1;margin:0;min-width:8px}
#carrito-pnl{border-top:3px solid #ffb21e;flex-direction:column;max-height:calc(100vh - 112px);overflow:hidden}
#carrito-pnl>*{flex:none}
#anular{color:#ffb4b4;font-size:13px;padding:8px 0 2px}#anular:hover{color:#fff}
#carrito-pnl .cesta-lista{flex:1 1 auto;min-height:60px;overflow-y:auto;margin-right:-6px;padding-right:6px;scrollbar-width:thin;scrollbar-color:rgba(255,178,30,.5) transparent}
#carrito-pnl .cesta-lista::-webkit-scrollbar{width:6px}
#carrito-pnl .cesta-lista::-webkit-scrollbar-thumb{background:rgba(255,178,30,.5);border-radius:6px}
.btn-main{border-radius:999px;padding:12px 16px;font-size:14.5px}
.pill{background:linear-gradient(180deg,#ffb21e,#ff9a1f)!important;color:#1a1204!important;border:0!important;box-shadow:0 6px 18px rgba(255,150,30,.35)}
.pill:hover{filter:brightness(1.08)}

/* barra de búsqueda */
.bus{padding:12px!important;border-radius:22px!important}
.bus-fila{display:flex;gap:8px}
.bus-fila input{flex:1;min-width:0;padding:12px 16px;border-radius:999px;border:1px solid var(--pal-borde);background:rgba(255,255,255,.08);
  color:#fff;font:inherit;outline:0}
.bus-fila input:focus{border-color:#ffb21e;box-shadow:0 0 0 3px rgba(255,178,30,.2)}
.bus-fila input::placeholder{color:#8f9bd6}
.bus-fila button{border:0;border-radius:999px;padding:0 20px;font:700 14px "Public Sans",system-ui,sans-serif;cursor:pointer;color:#1a1204;
  background:linear-gradient(180deg,#ffb21e,#ff9a1f)}
.bus-fila button:disabled{filter:grayscale(.6);cursor:default}
.bus-nota{display:block;margin:8px 6px 0;color:#8f9bd6;font-size:11.5px}
.bus-res{max-height:42vh;overflow:auto;margin-bottom:10px;display:grid;gap:8px}
.bus-ent{display:flex;justify-content:space-between;gap:10px;align-items:flex-start;color:#bfe0ff;font-weight:600}
.bus-x{border:1px solid var(--pal-borde);background:rgba(255,255,255,.08);color:#fff;border-radius:999px;padding:4px 12px;cursor:pointer;font:inherit;font-size:12px}
.bus-av{color:#ffd37a;font-size:12.5px}
.bus-opcion{display:block;width:100%;text-align:left;padding:11px 14px;border-radius:14px;cursor:pointer;color:#fff;font:inherit;
  background:rgba(255,255,255,.07);border:1px solid var(--pal-borde);transition:background .12s,border-color .12s}
.bus-opcion:hover{background:rgba(255,178,30,.14);border-color:rgba(255,178,30,.6)}

/* ===== Móvil (body.movil: pantalla estrecha o muy baja) ===== */
#acciones-movil,#barra-inferior{display:contents}
.bus-abrir,.bus-cerrar-movil,.panel-x{display:none}
.movil{overscroll-behavior:none;-webkit-tap-highlight-color:transparent}
.movil #acciones-movil{display:flex;position:fixed;top:84px;left:12px;right:12px;z-index:3;flex-wrap:wrap;gap:8px;pointer-events:none}
.movil #acciones-movil>*{pointer-events:auto;position:static!important;transform:none!important;left:auto!important;top:auto!important;
  margin:0!important;padding:9px 13px!important;font-size:12.5px!important;line-height:1.1!important;max-width:100%;box-sizing:border-box}
.movil #acciones-movil>*[style*="display: none"]{display:none!important}
.movil .sel-evento{top:40px!important;left:12px!important;right:84px;width:auto;max-width:none}
.movil .sel-evento select{width:100%!important;font-size:13.5px;padding:8px 32px 8px 14px;text-overflow:ellipsis}
.movil #barra-inferior{display:flex;position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:3;
  gap:8px;align-items:flex-end;pointer-events:none}
.movil #barra-inferior>*{pointer-events:auto;position:static!important;transform:none!important;margin:0!important}
.movil .ley{width:auto!important;max-width:none!important;flex:none}
.movil .ley.cerrada .ley-cab{padding:9px 14px;font-size:12.5px}
.movil #barra-inferior>.ley:not(.cerrada){position:fixed!important;left:12px!important;right:12px!important;bottom:calc(12px + env(safe-area-inset-bottom))!important;
  z-index:7!important;max-height:62vh;overflow:auto}
.movil .ley-zonas{grid-template-columns:1fr 1fr}
.movil .bus-abrir{white-space:nowrap}
.movil #dia-btn~.bus-abrir,.movil #barra-inferior:has(#dia-btn) .bus-abrir{padding-left:8px!important;padding-right:8px!important;font-size:12.5px!important;gap:6px}
.movil #techo-btn{position:static!important;padding:9px 14px!important;font-size:12.5px!important}
.movil #dia-btn{position:static!important;flex:none;padding:0!important;width:42px;min-height:38px;font-size:18px!important}
.movil #luces-btn{position:static!important;flex:none;padding:10px 14px!important;font-size:12.5px!important;min-height:38px;box-sizing:border-box}
.movil .bus-abrir{display:flex;align-items:center;justify-content:center;gap:8px;flex:1;min-height:38px;border:0;border-radius:999px;padding:0 14px;
  font:700 13px "Public Sans",system-ui,sans-serif;color:#1a1204;cursor:pointer;background:linear-gradient(180deg,#ffb21e,#ff9a1f);
  box-shadow:0 6px 18px rgba(255,150,30,.3)}
.movil .bus-abrir svg{width:16px;height:16px;flex:none}
.movil .bus{position:fixed!important;left:12px!important;right:12px!important;width:auto!important;transform:none!important;
  bottom:calc(12px + env(safe-area-inset-bottom))!important;z-index:8!important;padding:12px!important}
.movil .bus:not(.abierto){display:none}
.movil .bus-nota{display:none}
.movil .bus-fila{margin-right:34px}
.movil .bus-cerrar-movil{display:grid;place-items:center;position:absolute;top:10px;right:10px;width:30px;height:30px;border-radius:50%;
  border:1px solid var(--pal-borde);background:rgba(255,255,255,.08);color:#fff;font:700 18px/1 system-ui;cursor:pointer;padding:0}
.movil .bus-res{max-height:38vh;margin-right:0}
.movil .bus-fila input{font-size:16px}  /* 16px: iOS no hace zoom al escribir */

.movil #carrito-pnl{left:12px!important;right:12px!important;top:auto!important;width:auto!important;max-width:none!important;
  bottom:calc(60px + env(safe-area-inset-bottom))!important;max-height:min(52vh,calc(100dvh - 240px))!important;overflow-y:auto!important;
  padding:10px 12px;font-size:12.5px;line-height:1.4;z-index:4!important}
.movil #carrito-pnl .pasos{margin-bottom:8px}
.movil #carrito-pnl .cesta-lista{flex:none;max-height:92px;overflow-y:auto}
.movil #carrito-pnl .total{margin:8px 0 10px;padding-top:8px;font-size:16px}
.movil #carrito-pnl .btn-main{padding:11px 14px}
.movil #carrito-pnl .campo{padding:10px 12px;font-size:16px;margin-bottom:8px}
.movil #carrito-pnl .crono{padding:6px 12px;margin-bottom:8px}

.movil #panel-sector{left:12px!important;right:12px!important;bottom:calc(60px + env(safe-area-inset-bottom))!important;min-width:0!important;
  width:auto!important;padding:12px 14px;z-index:5!important}
.movil #panel-sector .sec-cab{margin:-12px -14px 8px;padding:10px 44px 10px 14px}
.movil #panel-sector .sec-ins{width:32px;height:32px;font-size:11px;border-radius:10px}
.movil #panel-sector .sec-titulo{font-size:15px!important}
.movil #panel-sector .barra{margin:2px 0 6px}
.movil #panel-sector .btn-main{margin-top:8px!important;padding:11px 14px}
.movil .panel-x{display:grid;place-items:center;position:absolute;top:9px;right:10px;width:30px;height:30px;border-radius:50%;
  border:1px solid var(--pal-borde);background:rgba(0,0,0,.28);color:#fff;font:700 18px/1 system-ui;cursor:pointer;padding:0;z-index:2}
.movil:has(#panel-sector[style*="display: block"]) #carrito-pnl{display:none!important}
.movil:has(.bus.abierto) #panel-sector,.movil:has(.bus.abierto) #carrito-pnl{display:none!important}
.movil #nota-concierto{left:12px!important;right:12px!important;top:128px!important;max-width:none!important;font-size:11.5px!important;
  padding:7px 12px!important;pointer-events:auto}
.movil .tip{display:none!important}
.movil.horizontal .sel-evento{right:auto;width:230px}
.movil.horizontal #acciones-movil{top:40px;left:252px;right:92px}
.movil.horizontal #nota-concierto{top:84px!important;right:auto!important;max-width:300px!important}
.movil.horizontal #carrito-pnl{left:auto!important;right:12px!important;top:84px!important;bottom:60px!important;width:min(330px,46vw)!important;max-height:none!important}
.movil.horizontal #panel-sector{left:auto!important;right:12px!important;width:min(300px,46vw)!important}
.movil.horizontal .bus{left:auto!important;width:min(460px,70vw)!important}
.movil.horizontal .bus-abrir{flex:none;min-width:190px}
.movil.horizontal #barra-inferior{justify-content:flex-start}
.movil.horizontal #barra-inferior>.ley:not(.cerrada){right:auto!important;width:min(340px,60vw)!important}

/* botones fijos de arriba a la derecha (idioma) */
@media (max-width:700px){.ley{width:auto;max-width:calc(100vw - 24px)}}
@media (max-width:700px){
  .pnl{padding:11px 13px;border-radius:14px}
}
`;

export function inyectarEstilos() {
  if (document.getElementById("estilos-palco")) return;
  const s = document.createElement("style");
  s.id = "estilos-palco";
  s.textContent = CSS;
  document.head.appendChild(s);
}
