/* HUB RJ — Mapa territorial interativo. Malha: IBGE via br-geojson (CC0).
   Fases 01/02: quadros municipais dos relatórios de execução. Vitrine: projetos atuais. */
(function(){
"use strict";
const phaseCities={
 f1:{"Rio de Janeiro":118,"Duque de Caxias":1,"Itaguaí":1,"Nova Iguaçu":1,"Niterói":24,"Maricá":7,"São Gonçalo":7,"Magé":2,"Petrópolis":17,"Nova Friburgo":7,"Cordeiro":1,"Macuco":1,"Campos dos Goytacazes":14,"Macaé":2,"São Fidélis":1,"Itaperuna":8,"Bom Jesus do Itabapoana":2,"Santo Antônio de Pádua":1,"Angra dos Reis":10,"Vassouras":4,"Engenheiro Paulo de Frontin":3,"Miguel Pereira":1,"Três Rios":1,"Volta Redonda":3,"Barra Mansa":2,"Resende":2,"Barra do Piraí":1,"Araruama":1,"Armação dos Búzios":1,"Arraial do Cabo":1,"Cabo Frio":1},
 f2:{"Rio de Janeiro":76,"Itaguaí":1,"Nova Iguaçu":1,"Niterói":10,"Maricá":5,"São Gonçalo":6,"Magé":1,"Tanguá":1,"Petrópolis":14,"Nova Friburgo":4,"Cordeiro":1,"Macuco":1,"Campos dos Goytacazes":6,"Macaé":1,"São Fidélis":1,"Itaperuna":4,"Bom Jesus do Itabapoana":1,"Angra dos Reis":2,"Vassouras":2,"Engenheiro Paulo de Frontin":2,"Barra do Piraí":1,"Volta Redonda":4,"Barra Mansa":1,"Resende":2,"Araruama":1,"Armação dos Búzios":1}
};
const poles={
 "Rio de Janeiro":["Rio de Janeiro","Duque de Caxias","Itaguaí","Nova Iguaçu"],
 "Niterói":["Niterói","Maricá","São Gonçalo","Magé","Tanguá"],
 "Petrópolis":["Petrópolis","Nova Friburgo","Cordeiro","Macuco"],
 "Campos dos Goytacazes":["Campos dos Goytacazes","Macaé","São Fidélis"],
 "Itaperuna":["Itaperuna","Bom Jesus do Itabapoana","Santo Antônio de Pádua"],
 "Angra dos Reis":["Angra dos Reis"],
 "Vassouras":["Vassouras","Engenheiro Paulo de Frontin","Miguel Pereira","Três Rios","Barra do Piraí"],
 "Volta Redonda":["Volta Redonda","Barra Mansa","Resende"],
 "Cabo Frio":["Araruama","Armação dos Búzios","Arraial do Cabo","Cabo Frio"]
};
const regions={"Rio de Janeiro":"Metropolitana","Niterói":"Metropolitana","Petrópolis":"Serrana","Campos dos Goytacazes":"Norte Fluminense","Itaperuna":"Noroeste Fluminense","Angra dos Reis":"Costa Verde","Vassouras":"Centro-Sul Fluminense","Volta Redonda":"Médio Paraíba","Cabo Frio":"Baixadas Litorâneas"};
const totals={f1:246,f2:150,vitrine:143};
const normal=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\s+/g," ").toLowerCase().trim();
const escape=s=>String(s??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
const cityPole={};Object.entries(poles).forEach(([p,cities])=>cities.forEach(city=>cityPole[normal(city)]=p));
let geo=null, geoPromise=null, context={projects:[]}, state={phase:"f2",mode:"municipio",region:"",pole:"",city:"",area:""}, isMounted=false;
const getGeo=()=>geo?Promise.resolve(geo):(geoPromise||(geoPromise=fetch("data/rj-municipios.geojson").then(r=>{if(!r.ok)throw Error("Malha indisponível");return r.json();}).then(v=>(geo=v)).catch(err=>{geoPromise=null;throw err;})));
function counts(){
 if(state.phase!=="vitrine")return {...phaseCities[state.phase]};
 let data=context.projects||[];
 if(state.area)data=data.filter(p=>p.area===state.area);
 const out={};data.forEach(p=>{out[p.city]=(out[p.city]||0)+1;});return out;
}
const poleFor=c=>cityPole[normal(c)]||"";
function filteredRows(){
 const ct=counts();
 return Object.entries(ct).filter(([city,n])=>n>0&&(!state.region||regions[poleFor(city)]===state.region)&&(!state.pole||poleFor(city)===state.pole)&&(!state.city||normal(city)===normal(state.city))).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],"pt-BR"));
}
const points=(geom)=>{let out=[];const visit=a=>{if(typeof a[0]==="number")out.push(a);else a.forEach(visit)};visit(geom.coordinates);return out};
const bbox={minX:-44.99,maxX:-40.85,minY:-23.48,maxY:-20.66},W=920,H=570, pad=19;
const project=([x,y])=>[pad+(x-bbox.minX)/(bbox.maxX-bbox.minX)*(W-2*pad),pad+(bbox.maxY-y)/(bbox.maxY-bbox.minY)*(H-2*pad)];
const shapes=(geometry)=>{
 const pols=geometry.type==="MultiPolygon"?geometry.coordinates:[geometry.coordinates];
 return pols.map(poly=>poly.map(ring=>ring.map((p,i)=>(i?"L":"M")+project(p).map(v=>v.toFixed(1)).join(" ")).join(" ")+" Z").join(" ")).join(" ");
};
function center(f){
 const ps=points(f.geometry), xs=ps.map(p=>p[0]),ys=ps.map(p=>p[1]);
 return project([(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2]);
}
const byKey=items=>Object.fromEntries(items.map(([n,v])=>[normal(n),v]));
function render(){
 const root=document.getElementById("rxTerritoryMap");if(!root)return;
 isMounted=true;
 if(!geo){root.innerHTML='<p class="rx-map-note">Carregando mapa dos municípios...</p>';getGeo().then(render).catch(()=>{root.innerHTML='<p class="rx-map-note">Não foi possível carregar a malha do mapa. Os indicadores por município permanecem disponíveis nas abas.</p>'});return;}
 const rows=filteredRows(),countMap=byKey(rows),sum=rows.reduce((n,x)=>n+x[1],0),unique=rows.length;
 const base=counts(),all=Object.entries(base).filter(x=>x[1]>0);
 const poleRows=Object.keys(poles).map(p=>[p,rows.filter(([c])=>poleFor(c)===p).reduce((n,x)=>n+x[1],0)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
 const areas=Array.from(new Set((context.projects||[]).map(p=>p.area).filter(Boolean))).sort((a,b)=>a.localeCompare(b,"pt-BR"));
 const regionOptions=[...new Set(Object.values(regions))].sort((a,b)=>a.localeCompare(b,"pt-BR")).map(r=>'<option value="'+escape(r)+'"'+(state.region===r?' selected':'')+'>'+escape(r)+'</option>').join("");
 const poleOptions=Object.keys(poles).filter(p=>!state.region||regions[p]===state.region).map(p=>'<option value="'+escape(p)+'"'+(state.pole===p?' selected':'')+'>'+escape(p)+'</option>').join("");
 const cityOptions=all.filter(([c])=>(!state.region||regions[poleFor(c)]===state.region)&&(!state.pole||poleFor(c)===state.pole)).sort((a,b)=>a[0].localeCompare(b[0],"pt-BR")).map(([c])=>'<option value="'+escape(c)+'"'+(normal(state.city)===normal(c)?' selected':'')+'>'+escape(c)+'</option>').join("");
 const areaOptions=areas.map(a=>'<option value="'+escape(a)+'"'+(state.area===a?' selected':'')+'>'+escape(a)+'</option>').join("");
 const absBase=totals[state.phase],max=Math.max(1,...Object.values(countMap));
 let svg='<svg class="rx-rj-map" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Mapa geográfico interativo dos municípios do estado do Rio de Janeiro">';
 svg+='<rect width="'+W+'" height="'+H+'" rx="18" fill="#eaf5ff"/>';
 geo.features.forEach(f=>{
   const name=f.properties.nome,n=countMap[normal(name)]||0,selected=state.city&&normal(state.city)===normal(name);
   const cls=n?'rx-rj-active':'rx-rj-empty';
   const alpha=n?(.26+.65*Math.sqrt(n/max)):0;
   const color=n?('rgba(19,132,199,'+alpha.toFixed(2)+')'):'#d9e8f2';
   svg+='<path class="'+cls+'" data-city="'+escape(name)+'" d="'+shapes(f.geometry)+'" fill="'+color+'" stroke="'+(selected?'#ff9a22':'#fff')+'" stroke-width="'+(selected?3.2:1.15)+'" tabindex="'+(n?0:-1)+'" '+(n?'role="button" aria-label="'+escape(name)+': '+n+' projetos. Clique para filtrar."':'aria-hidden="true"')+'><title>'+escape(name)+': '+n+' projetos</title></path>';
 });
 const marked=state.mode==="polo"?poleRows:rows;
 marked.slice(0,70).forEach(([name,val])=>{
   const f=geo.features.find(f=>normal(f.properties.nome)===normal(name));if(!f)return;
   const [x,y]=center(f),r=4+Math.sqrt(val/Math.max(max,1))*19;
   svg+='<g class="rx-rj-bubble" data-city="'+escape(name)+'" tabindex="0" role="button" aria-label="'+escape(name)+', '+val+' projetos"><circle cx="'+x+'" cy="'+y+'" r="'+r.toFixed(1)+'" fill="#0b3c84" fill-opacity=".83" stroke="#fff" stroke-width="2"><title>'+escape(name)+': '+val+' projetos</title></circle>'+ (val>=8?'<text x="'+x+'" y="'+(y+4)+'" fill="#fff" text-anchor="middle" font-weight="800" font-size="12" pointer-events="none">'+val+'</text>':'')+'</g>';
 });
 svg+='</svg>';
 const table=state.mode==="polo"?poleRows:rows;
 root.innerHTML='<div class="rx-map-toolbar">'+
 '<label>Base<select id="rxMapPhase"><option value="f1"'+(state.phase==="f1"?' selected':'')+'>Fase 01 · 246 projetos</option><option value="f2"'+(state.phase==="f2"?' selected':'')+'>Fase 02 · 150 startups</option><option value="vitrine"'+(state.phase==="vitrine"?' selected':'')+'>Vitrine · 143 projetos</option></select></label>'+
 '<label>Visualização<select id="rxMapMode"><option value="municipio">Por município</option><option value="polo"'+(state.mode==="polo"?' selected':'')+'>Por polo de referência</option></select></label>'+
 '<label>Região<select id="rxMapRegion"><option value="">Todas as regiões</option>'+regionOptions+'</select></label>'+
 '<label>Polo<select id="rxMapPole"><option value="">Todos os polos</option>'+poleOptions+'</select></label>'+
 '<label>Município<select id="rxMapCity"><option value="">Todos os municípios</option>'+cityOptions+'</select></label>'+
 '<label class="'+(state.phase==="vitrine"?'':'rx-map-hidden')+'">Área de conhecimento<select id="rxMapArea" '+(state.phase==="vitrine"?'':'disabled')+'><option value="">Todas as áreas</option>'+areaOptions+'</select></label>'+
 '<button type="button" id="rxMapReset" class="rx-map-reset">Limpar filtros</button></div>'+
 '<div class="rx-map-summary" aria-live="polite"><strong>'+sum.toLocaleString('pt-BR')+'</strong> projetos no recorte · <strong>'+unique+'</strong> municípios · <span>Base completa: '+absBase+'</span></div>'+
 '<div class="rx-map-layout"><div class="rx-map-graphic">'+svg+'<p class="rx-map-note">Fonte cartográfica: malha municipal IBGE. Círculos proporcionais à quantidade de projetos. Clique em um município para filtrar.</p></div><div class="rx-map-side"><h4>'+(state.mode==="polo"?'Polos de referência':'Municípios')+'</h4><div class="rx-map-list">'+table.map(([name,n])=>'<button type="button" data-map-name="'+escape(name)+'"><span>'+escape(name)+'</span><strong>'+n+'</strong></button>').join('')+(table.length?'':'<p>Nenhum projeto neste recorte.</p>')+'</div><p class="rx-map-note">'+(state.phase==="vitrine"?'Recorte atualizado a partir das 143 fichas públicas; área e município sincronizados com o Observatório.':'Contagens históricas do relatório de execução, independentes da vitrine atual.')+'</p></div></div>';
 const onchange=e=>{
   const id=e.target.id, val=e.target.value;
   if(id==="rxMapPhase"){state.phase=val;state.region="";state.pole="";state.city="";state.area="";}
   if(id==="rxMapMode")state.mode=val;
   if(id==="rxMapRegion"){state.region=val;state.pole="";state.city="";}
   if(id==="rxMapPole"){state.pole=val;state.city="";}
   if(id==="rxMapCity")state.city=val;
   if(id==="rxMapArea")state.area=val;
   syncToObs();render();
 };
 ["rxMapPhase","rxMapMode","rxMapRegion","rxMapPole","rxMapCity","rxMapArea"].forEach(id=>root.querySelector("#"+id)?.addEventListener("change",onchange));
 root.querySelector("#rxMapReset")?.addEventListener("click",()=>{state.region="";state.pole="";state.city="";state.area="";syncToObs();render();});
 root.querySelectorAll("[data-city]").forEach(el=>{const hit=()=>{if(!countMap[normal(el.dataset.city)])return;if(state.mode==="polo"&&el.classList.contains("rx-rj-bubble")){state.pole=state.pole===el.dataset.city?"":el.dataset.city;state.city="";}else{state.city=normal(state.city)===normal(el.dataset.city)?"":el.dataset.city;}syncToObs();render();};el.addEventListener("click",hit);el.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();hit();}})});
 root.querySelectorAll("[data-map-name]").forEach(el=>el.addEventListener("click",()=>{if(state.mode==="polo"){state.pole=el.dataset.mapName;state.city="";}else{state.city=el.dataset.mapName;}syncToObs();render();}));
}
function syncToObs(){
 if(state.phase!=="vitrine")return;
 const city=document.getElementById("obsCity"),area=document.getElementById("obsArea");
 if(!city||!area)return;
 city.value=state.city||"";area.value=state.area||"";
 if(typeof updateObservatory==="function")updateObservatory();
 const projectCity=document.getElementById("cityFilter"),projectArea=document.getElementById("areaFilter");
 if(projectCity&&projectArea){projectCity.value=state.city||"";projectArea.value=state.area||"";if(typeof filter==="function")filter();}
}
function syncFromObs(){
 if(!isMounted||state.phase!=="vitrine")return;
 const city=document.getElementById("obsCity"),area=document.getElementById("obsArea");
 if(!city||!area)return;
 if(state.city!==city.value||state.area!==area.value){
  state.city=city.value;state.area=area.value;
  if(state.city&&state.pole&&poleFor(state.city)!==state.pole)state.pole="";
  const vfCity=document.getElementById("cityFilter"),vfArea=document.getElementById("areaFilter");
  if(vfCity&&vfArea){vfCity.value=state.city;vfArea.value=state.area;if(typeof filter==="function")filter();}
  render();
 }
}
function syncFromVitrine(){
 if(!isMounted||state.phase!=="vitrine")return;
 const city=document.getElementById("cityFilter"),area=document.getElementById("areaFilter");
 if(!city||!area)return;
 if(state.city!==city.value||state.area!==area.value){
  state.city=city.value;state.area=area.value;
  if(state.city&&state.pole&&poleFor(state.city)!==state.pole)state.pole="";
  const obsCity=document.getElementById("obsCity"),obsArea=document.getElementById("obsArea");
  if(obsCity&&obsArea){obsCity.value=state.city;obsArea.value=state.area;if(typeof updateObservatory==="function")updateObservatory();}
  render();
 }
}
window.HUBRJTerritory={mount:(projects)=>{context.projects=projects||[];render();},syncFromObs,syncFromVitrine};
})();