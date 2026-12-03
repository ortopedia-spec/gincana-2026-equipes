import {api,donationsReady} from './donations-api.js?v=20261103-4';
import {products as staticProducts} from './catalog.js';
const $=id=>document.getElementById(id);
const el=(tag,cls='',text='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
const button=(label,cls,fn)=>{const n=el('button',cls,label);n.type='button';n.addEventListener('click',fn);return n;};
const region=$('result-region'),searchPanel=$('search-panel'),adminButton=$('validator-open');
let currentPerson=null,currentTeam=null,authToken='',adminEmail='',adminName='',returnToProfessional=null;
function show(node){searchPanel.hidden=true;region.replaceChildren(node);window.scrollTo({top:0,behavior:'instant'});}
function back(){searchPanel.hidden=false;if(returnToProfessional)returnToProfessional();else region.replaceChildren();}
function shell(kicker,title){const box=el('section','donation-panel');box.append(el('p','section-kicker',kicker),el('h2','',title));return box;}
function notice(box,text,kind=''){let n=box.querySelector('.donation-notice');if(!n){n=el('p','donation-notice');box.prepend(n);}n.className='donation-notice '+kind;n.textContent=text;}
function showConfirmation(result,correction){
  const dialog=el('dialog','validation-confirmation'),title=el('h2','',correction?'Correção confirmada':'Validação confirmada'),message=el('p','',`${result.protocol} · ${result.confirmedPoints} pontos confirmados`),ok=button('OK','primary-button',()=>dialog.close());
  title.id='validation-confirmation-title';dialog.setAttribute('aria-labelledby',title.id);dialog.append(title,message,ok);dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();ok.focus({preventScroll:true});
}
function setBusy(btn,value,label){btn.disabled=value;btn.textContent=value?'Salvando…':label;}
function parseQuantity(value){if(!/^(0|[1-9]\d*)$/.test(value)||Number(value)>1000000||!Number.isSafeInteger(Number(value)))throw new Error('Use somente quantidades inteiras de 0 a 1.000.000.');return Number(value);}
function quantityRow(product,initial,onChange,declared=null){
  const row=el('div','product-row'),description=el('div','product-description');description.append(el('strong','',product.nome||product.name),el('small','',`${product.referencia||product.reference} · ${product.pontos||product.unitPoints} pontos por unidade`));
  if(declared!==null)description.append(el('small','declared-label',`Declarado: ${declared}`));
  const controls=el('div','quantity-controls'),input=el('input');input.type='number';input.inputMode='numeric';input.min='0';input.max='1000000';input.step='1';input.value=String(initial);input.setAttribute('aria-label',`Quantidade de ${product.nome||product.name}`);
  const step=delta=>{let q;try{q=input.value.trim()===''?0:parseQuantity(input.value);}catch(error){input.setCustomValidity(error.message);input.reportValidity();return;}input.value=String(Math.min(1000000,Math.max(0,q+delta)));input.setCustomValidity('');onChange();};
  const minus=button('−','quantity-button',()=>step(-1));
  const plus=button('+','quantity-button',()=>step(1));
  input.addEventListener('input',onChange);controls.append(minus,input,plus);
  const subtotal=el('strong','item-subtotal','0 pontos');row.append(description,controls,subtotal);
  return {row,input,subtotal,id:product.id||product.productId,points:product.pontos||product.unitPoints};
}
function recalc(rows,total){let sum=0;for(const row of rows){try{const q=parseQuantity(row.input.value);const pts=q*row.points;row.subtotal.textContent=`${pts} pontos`;sum+=pts;row.input.setCustomValidity('');}catch(e){row.input.setCustomValidity(e.message);row.subtotal.textContent='—';total.textContent='Corrija as quantidades';return false;}}total.textContent=`${sum} pontos`;return true;}
function getCatalog(){return staticProducts;}
export function setProfessional(person,team,renderAgain){currentPerson=person;currentTeam=team;returnToProfessional=renderAgain;}
export function professionalActions(){if(!donationsReady||!currentPerson)return null;const actions=el('div','professional-actions');actions.append(button('Cadastrar doação','primary-button',()=>openDonation()),button('Doações validadas','secondary-button',()=>openHistory()));return actions;}
async function openDonation(){
  const person=currentPerson,team=currentTeam,box=shell('Doação de alimentos','Cadastrar doação');box.append(el('p','donation-context',`${person.nome} · ${team.nome}`),el('p','muted','Informe unidades das referências indicadas. A pontuação é prevista e depende da conferência do Serviço Social.'));
  const list=el('div','product-list'),total=el('strong','total-points','0 pontos'),footer=el('div','donation-footer');box.append(list,el('p','total-label','Total previsto'),total,footer);const backButton=button('Voltar','secondary-button',back);footer.append(backButton);show(box);
  try{const products=getCatalog();const rows=products.map(p=>quantityRow(p,0,()=>recalc(rows,total)));rows.forEach(r=>list.append(r.row));const key=crypto.randomUUID();const save=button('Salvar doação','primary-button',async()=>{
    if(!recalc(rows,total)){notice(box,'Corrija as quantidades.','error');return;}const items=rows.map(r=>({produtoId:r.id,quantidade:parseQuantity(r.input.value)})).filter(i=>i.quantidade>0);if(!items.length){notice(box,'Selecione ao menos um alimento.','error');return;}
    setBusy(save,true,'Salvar doação');backButton.disabled=true;try{const result=await api('createDonation',{professionalId:person.id,idempotencyKey:key,items});const done=shell('Cadastro concluído','Doação cadastrada!');done.append(el('p','donation-protocol',result.protocol),el('p','','Doação cadastrada! Leve sua doação até o Serviço Social para validação.'),el('p','projected-label',`${result.points} pontos previstos`),button('Nova doação','primary-button',()=>openDonation()),button('Voltar à equipe','secondary-button',back));show(done);}catch(e){notice(box,e.message,'error');}finally{setBusy(save,false,'Salvar doação');backButton.disabled=false;}
  });footer.prepend(save);
  }catch(e){notice(box,e.message,'error');}
}
async function openHistory(){const person=currentPerson,box=shell('Histórico','Doações validadas');box.append(el('p','donation-context',person.nome),button('Voltar','secondary-button',back));show(box);notice(box,'Carregando histórico…');try{const data=await api('validatedDonations',{professionalId:person.id});box.querySelector('.donation-notice').remove();box.append(el('p','confirmed-total',`Total confirmado: ${data.totalConfirmed} pontos`));if(!data.donations.length)box.append(el('p','muted','Ainda não há doações validadas.'));for(const d of data.donations){const card=el('article','donation-record');card.append(el('h3','',d.protocol),el('p','',`${new Date(d.createdAt).toLocaleString('pt-BR')} · ${d.confirmedPoints} pontos confirmados`));for(const item of d.items.filter(i=>i.received>0))card.append(el('p','',`${item.name}: ${item.received} ${item.reference} · ${item.confirmedPoints} pontos`));box.append(card);}}catch(e){notice(box,e.message,'error');}}
function openAdmin(){const box=shell('Serviço Social','Validar doações');box.append(button('Voltar','secondary-button',back));show(box);if(authToken){renderAdmin(box);return;}const form=el('form','validator-login'),emailLabel=el('label','', 'E-mail'),email=el('input'),passwordLabel=el('label','','Senha'),password=el('input'),submit=el('button','primary-button','Entrar');email.type='email';email.required=true;email.autocomplete='username';email.id='validator-email';emailLabel.htmlFor=email.id;password.type='password';password.required=true;password.autocomplete='off';password.id='validator-password';passwordLabel.htmlFor=password.id;submit.type='submit';form.append(emailLabel,email,passwordLabel,password,submit);box.append(form);form.addEventListener('submit',async e=>{e.preventDefault();submit.disabled=true;submit.textContent='Entrando…';const typedPassword=password.value;password.value='';try{const result=await api('authorize',{email:email.value,password:typedPassword});authToken=result.sessionToken;adminEmail=result.email;adminName=result.name;renderAdmin(box);}catch(error){notice(box,error.message,'error');}finally{submit.disabled=false;submit.textContent='Entrar';}});}
async function signOut(box){try{await api('logout',{},authToken);authToken='';adminEmail='';adminName='';openAdmin();}catch(error){notice(box,'Não foi possível encerrar a sessão. Tente novamente.','error');}}
function renderAdmin(box){
  box.replaceChildren(el('p','section-kicker','Serviço Social'),el('h2','','Consultar doações'),el('p','muted',`${adminName||adminEmail} · ${adminEmail}`),button('Sair','secondary-button',()=>signOut(box)));
  const form=el('form','admin-search'),input=el('input');input.type='search';input.placeholder='Nome do profissional ou protocolo';input.required=true;input.minLength=2;input.setAttribute('aria-label','Nome ou protocolo');const submit=el('button','primary-button','Pesquisar');submit.type='submit';form.append(input,submit);const list=el('div','admin-results'),teamSearch=button('Ver equipes com pendências','secondary-button admin-team-search',showPendingTeams);box.append(form,teamSearch,list);
  let matches=[],viewVersion=0;
  const showMatches=()=>{viewVersion++;list.replaceChildren();if(!matches.length){list.textContent='Nenhum profissional encontrado.';return;}for(const person of matches){const label=`${person.name} · ${person.teamName} · ${person.donationCount} ${person.donationCount===1?'doação':'doações'}`;list.append(button(label,'option professional-result',()=>showProfessional(person)));}};
  const cardForDonation=d=>{const validated=d.status==='VALIDADA',status=validated?'validada':'aguardando validação',date=new Date(d.createdAt).toLocaleString('pt-BR');return button(`${d.protocol} · ${date} · ${status}`,`option donation-result ${validated?'donation-result--validated':'donation-result--pending'}`,()=>openReview(d.id,validated));};
  const renderGroup=(title,donations,validated)=>{const section=el('section','admin-donation-section');section.append(el('h3','',title));if(!donations.length)section.append(el('p','muted',validated?'Nenhuma doação validada.':'Nenhuma solicitação aguardando confirmação.'));else donations.forEach(d=>section.append(cardForDonation(d)));list.append(section);};
  async function showPendingTeams(){
    show(box);const request=++viewVersion;list.replaceChildren(el('p','muted','Buscando equipes com pendências…'));
    try{
      const data=await api('pendingTeams',{},authToken);if(request!==viewVersion)return;list.replaceChildren();
      if(!data.teams.length){list.append(el('p','muted','Não há itens pendentes de validação.'));return;}
      list.append(el('h3','admin-person-heading','Equipes com pendências'));
      for(const team of data.teams){
        const label=`${team.teamName} · ${team.pendingPoints} pontos · ${team.pendingUnits} unidades · ${team.donationCount} doações`;
        list.append(button(label,'option professional-result',()=>showPendingTeam(team)));
      }
    }catch(error){if(request===viewVersion)list.replaceChildren(el('p','donation-notice error',error.message));}
  }
  async function showPendingTeam(team){
    show(box);const request=++viewVersion;list.replaceChildren(button('Voltar às equipes pendentes','secondary-button',showPendingTeams),el('h3','admin-person-heading',team.teamName));
    const loading=el('p','muted','Carregando itens pendentes…');list.append(loading);
    try{
      const data=await api('pending',{teamId:team.teamId,pendingOnly:true},authToken);if(request!==viewVersion)return;loading.remove();
      if(!data.donations.length){list.append(el('p','muted','Esta equipe não tem mais itens pendentes.'));return;}
      const totals=data.donations.reduce((sum,d)=>({itemCount:sum.itemCount+(Number(d.pendingItemCount)||0),units:sum.units+(Number(d.pendingUnits)||0),points:sum.points+(Number(d.pendingPoints)||0)}),{itemCount:0,units:0,points:0});list.append(el('p','muted',`${totals.itemCount} linhas de itens · ${totals.units} unidades · ${totals.points} pontos a validar`));
      for(const donation of data.donations){
        const card=el('article','pending-donation-card'),remaining=donation.items.map(item=>({item,quantity:Math.max(0,(Number(item.declared)||0)-(item.received===null?0:Number(item.received)||0))})).filter(x=>x.quantity>0);
        const buttonLabel=`${donation.professionalName} · ${donation.protocol} · ${donation.pendingPoints} pontos pendentes`;
        card.append(button(buttonLabel,`option donation-result ${donation.status==='VALIDADA'?'donation-result--validated':'donation-result--pending'}`,()=>openReview(donation.id,donation.status==='VALIDADA',()=>showPendingTeam(team))));
        for(const entry of remaining)card.append(el('p','',`${entry.item.name}: faltam ${entry.quantity} unidade(s) · ${entry.quantity*(Number(entry.item.unitPoints)||0)} pontos`));
        list.append(card);
      }
    }catch(error){if(request===viewVersion){loading.className='donation-notice error';loading.textContent=error.message;}}
  }
  async function showProfessional(person){
    const request=++viewVersion;list.replaceChildren(button('Voltar aos profissionais','secondary-button',showMatches),el('h3','admin-person-heading',`${person.name} · ${person.teamName}`));const loading=el('p','muted','Carregando doações…');list.append(loading);
    try{
      const data=await api('pending',{query:person.name},authToken);if(request!==viewVersion)return;const donations=data.donations.filter(d=>d.professionalId===person.id).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));const pending=donations.filter(d=>d.status!=='VALIDADA'),validated=donations.filter(d=>d.status==='VALIDADA');
      const confirmedPoints=donations.reduce((sum,d)=>sum+(Number(d.confirmedPoints)||0),0),toValidatePoints=pending.reduce((sum,d)=>sum+Math.max(0,(Number(d.projectedPoints)||0)-(Number(d.confirmedPoints)||0)),0);
      const summary=el('div','validator-summary');for(const [label,value,cls] of [['Pontos validados',confirmedPoints,'validator-summary-card--validated'],['Pontos a validar',toValidatePoints,'validator-summary-card--pending']]){const tile=el('article',`validator-summary-card ${cls}`);tile.append(el('span','',label),el('strong','',`${value} pontos`));summary.append(tile);}
      loading.remove();list.append(summary);renderGroup('Solicitações aguardando confirmação',pending,false);renderGroup('Doações validadas',validated,true);
    }catch(error){if(request===viewVersion){loading.className='donation-notice error';loading.textContent=error.message;}}
  }
  form.addEventListener('submit',async e=>{e.preventDefault();submit.disabled=true;list.textContent='Buscando…';viewVersion++;try{const data=await api('pending',{query:input.value},authToken),people=new Map();for(const d of data.donations){if(!people.has(d.professionalId))people.set(d.professionalId,{id:d.professionalId,name:d.professionalName,teamName:d.teamName,donationCount:0});people.get(d.professionalId).donationCount++;}matches=Array.from(people.values()).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));showMatches();}catch(error){list.textContent=error.message;}finally{submit.disabled=false;}});
}
async function openReview(id,correction=false,onReturn=()=>openAdmin()){const box=shell('Serviço Social',correction?'Corrigir doação':'Conferir doação');box.append(button('Voltar à busca','secondary-button',onReturn));show(box);notice(box,'Carregando doação…');try{const [d,products]=await Promise.all([api('detail',{donationId:id},authToken),getCatalog()]);box.querySelector('.donation-notice').remove();box.append(el('p','donation-context',`${d.professionalName} · ${d.teamName}`),el('p','donation-protocol',d.protocol),el('p','muted',`Previsto: ${d.projectedPoints} pontos · Confirmado: ${d.confirmedPoints} pontos`));const list=el('div','product-list'),total=el('strong','total-points','0 pontos');box.append(list,el('p','total-label','Pontos a confirmar'),total);let rows=[];const update=()=>recalc(rows,total);for(const item of d.items){const row=quantityRow(item,item.received===null?item.declared:item.received,update,item.declared);rows.push(row);list.append(row.row);}const extras=products.filter(p=>!d.items.some(i=>i.productId===p.id));const extraSelect=el('select','extra-select');extraSelect.append(new Option('Incluir alimento não declarado',''));extras.forEach(p=>extraSelect.append(new Option(p.nome,p.id)));box.append(extraSelect);extraSelect.addEventListener('change',()=>{const p=extras.find(x=>x.id===extraSelect.value);if(!p)return;const row=quantityRow(p,0,update,0);rows.push(row);list.append(row.row);extraSelect.querySelector(`option[value="${p.id}"]`).remove();extraSelect.value='';update();});update();let reason;if(correction){reason=el('textarea','reason');reason.placeholder='Justificativa da correção (mínimo de 10 caracteres)';reason.maxLength=500;box.append(reason);}const save=button(correction?'Salvar correção':'Salvar validação','primary-button',async()=>{if(!recalc(rows,total)){notice(box,'Corrija as quantidades.','error');return;}save.disabled=true;try{const result=await api(correction?'correct':'validate',{donationId:id,version:d.version,operationKey:operationKey,items:rows.map(r=>({produtoId:r.id,quantidade:parseQuantity(r.input.value)})),reason:reason?.value||''},authToken);showConfirmation(result,correction);save.remove();const personId=result.professionalId;const person=currentData?.profissionais?.find(p=>p.id===personId);if(person){currentPerson=person;currentTeam=currentData.equipes.find(t=>t.id===person.equipeId);box.append(button('Ver profissional','primary-button',()=>{back();selectProfessional?.(person);}));}}catch(e){notice(box,e.message,'error');save.disabled=false;}});const operationKey=crypto.randomUUID();box.append(save);}catch(e){notice(box,e.message,'error');}}
let currentData=null,selectProfessional=null;export function initDonations(data,onSelect){currentData=data;selectProfessional=onSelect;if(donationsReady){adminButton.hidden=false;adminButton.addEventListener('click',openAdmin);}}