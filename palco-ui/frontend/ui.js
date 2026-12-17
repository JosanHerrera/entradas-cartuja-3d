// Estilo de los paneles de la web (tarjetas de cristal oscuro, botones, entradas)
// Todo el aspecto vive aquí para que main.js solo cuente qué se muestra.
const CSS = `
:root{
  --pal-fondo:rgba(7,11,22,.78);
  --pal-borde:rgba(150,185,255,.16);
  --pal-texto:#eef3ff;
  --pal-suave:#9fb0cf;
  --pal-ambar:#ffb020;
  --pal-ambar-2:#ff8a1f;
  --pal-ok:#2ecc71;
}
.pnl{
  box-sizing:border-box;
  background:var(--pal-fondo);
  -webkit-backdrop-filter:blur(14px) saturate(140%);
  backdrop-filter:blur(14px) saturate(140%);
  border:1px solid var(--pal-borde);
  border-radius:16px;
  box-shadow:0 10px 36px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.05);
  color:var(--pal-texto);
  font:13px/1.5 Inter,"Segoe UI",system-ui,-apple-system,sans-serif;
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
.cesta-cab .n{font-size:12px;color:var(--pal-suave)}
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

@media (max-width:700px){
  .pnl{padding:11px 13px;border-radius:14px}
  .ley-zonas{grid-template-columns:1fr 1fr}
}
`;

export function inyectarEstilos() {
  if (document.getElementById("estilos-palco")) return;
  const s = document.createElement("style");
  s.id = "estilos-palco";
  s.textContent = CSS;
  document.head.appendChild(s);
}
