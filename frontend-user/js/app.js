/* WEB STORE — catalogue public */
let allProjects=[], categories=[], favoriteSlugs=new Set(), activeFilter='all', favoritesOnly=false, deferredInstallPrompt=null, projectPage=1, projectsLoading=false, projectsHasMore=true, projectsObserver=null;
const ICONS={heart:'<path d="M20.8 8.8c0 5.2-8.8 10.1-8.8 10.1S3.2 14 3.2 8.8A4.7 4.7 0 0 1 12 6.2a4.7 4.7 0 0 1 8.8 2.6Z"/>',chevron:'<path d="m9 18 6-6-6-6"/>',sparkles:'<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/>',code:'<path d="m8 8-4 4 4 4m8-8 4 4-4 4m-2-11-4 14"/>',tool:'<path d="M14.7 6.3a5 5 0 0 0-6.4 6.4L3 18l3 3 5.3-5.3a5 5 0 0 0 6.4-6.4L14 12l-2-2 2.7-3.7Z"/>',book:'<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22V5.5Z"/>',play:'<path d="m8 5 11 7-11 7V5Z"/>',briefcase:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',layers:'<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>'};
function svgIcon(name,cls=''){return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name]||ICONS.layers}</svg>`}
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function initials(v){return String(v||'WS').trim().split(/\s+/).map(x=>x[0]).join('').slice(0,2).toUpperCase()}
function applyIcon(box,p){const src=p.icon_url||p.icon_data;if(!box||!src)return;const img=new Image();img.alt='';img.loading='lazy';img.src=/^(data:|https?:\/\/)/i.test(src)?src:WebStoreAPI.getAssetUrl(src);img.onerror=()=>img.remove();box.replaceChildren(img)}
document.addEventListener('DOMContentLoaded',initStore);
async function initStore(){registerSW();bindInstall();bindOffline();bindSearch();bindFilters();
 const visitorReady=WebStoreAPI.trackVisitor().catch(e=>{console.warn('Suivi visiteur indisponible',e);return null});
 const q=new URLSearchParams(location.search), requested=q.get('category')||q.get('selected'); favoritesOnly=q.get('favorites')==='1';
 const results=await Promise.allSettled([WebStoreAPI.getCategories(),WebStoreAPI.getProjectsPage({},1)]);
 if(results[0].status==='fulfilled'){categories=Array.isArray(results[0].value)?results[0].value:[];renderCategories()}
 if(results[1].status==='fulfilled'){
  allProjects=Array.isArray(results[1].value)?results[1].value:[];
  if(requested){activeFilter=`category:${requested}`;const chosen=categories.find(c=>c.slug===requested);if(chosen)WebStoreAPI.trackActivity({type:'category',category:chosen.name})}
  if(favoritesOnly)await visitorReady;
  if(favoritesOnly)await loadFavoriteStates();
  if(favoritesOnly)document.getElementById('favoritesNav')?.classList.add('is-active');
  renderProjects();setupInfiniteScroll();window.dispatchEvent(new Event('webstore:content-ready'));
  await visitorReady;
  const favoriteTask=favoritesOnly?Promise.resolve():loadFavoriteStates().then(renderProjects);
  await Promise.allSettled([favoriteTask,loadRecommendations(),loadSponsoredCampaign()]);
  if(favoritesOnly)renderProjects();
 }else{showProjectError();}
}

function setupInfiniteScroll(){
 const list=document.getElementById('projectList');if(!list||!('IntersectionObserver'in window))return;
 let sentinel=document.getElementById('projectsLoadMore');
 if(!sentinel){sentinel=document.createElement('div');sentinel.id='projectsLoadMore';sentinel.className='projects-load-more';sentinel.setAttribute('aria-live','polite');list.insertAdjacentElement('afterend',sentinel);}
 if(projectsObserver)projectsObserver.disconnect();
 projectsObserver=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting))loadNextProjectPage();},{rootMargin:'500px 0px'});
 projectsObserver.observe(sentinel);
 updateLoadMoreState();
}
function updateLoadMoreState(){
 const sentinel=document.getElementById('projectsLoadMore');if(!sentinel)return;
 sentinel.hidden=!projectsHasMore;
 sentinel.textContent=projectsLoading?'Chargement des projets…':projectsHasMore?'':'';
}
async function loadNextProjectPage(){
 if(projectsLoading||!projectsHasMore)return;
 projectsLoading=true;updateLoadMoreState();
 try{
  const nextPage=projectPage+1;
  const batch=await WebStoreAPI.getProjectsPage({},nextPage);
  if(!Array.isArray(batch)||!batch.length){projectsHasMore=false;return;}
  projectPage=nextPage;allProjects.push(...batch);
  if(batch.length<30)projectsHasMore=false;
  if(!favoritesOnly&&batch.length){const slugs=await WebStoreAPI.getFavoriteStatuses(batch.map(p=>p.slug));slugs.forEach(slug=>favoriteSlugs.add(slug));}
  renderProjects();
 }catch(error){console.warn('Chargement des projets suivants indisponible',error);}
 finally{projectsLoading=false;updateLoadMoreState();}
}
async function loadSponsoredCampaign(){
 const home=document.querySelector('.home-content');if(!home)return;
 try{
  const campaigns=await WebStoreAPI.getSponsoredCampaigns();
  if(!Array.isArray(campaigns)||!campaigns.length)return;
  const section=document.createElement('section');section.className='sponsored-section';
  const heading=document.createElement('div');heading.className='sponsored-section-heading';
  const title=document.createElement('h2');title.textContent = 'Sponsorisé';
  const hint=document.createElement('span');hint.textContent='';
  heading.append(title,hint);
  const rail=document.createElement('div');rail.className='sponsored-rail';rail.setAttribute('aria-label','Campagnes sponsorisées');
  campaigns.forEach(campaign=>{
   const p=campaign.project;if(!p)return;
   const card=document.createElement('article');card.className='sponsored-card';
   const media=document.createElement('div');media.className='sponsored-media';
   const image=campaign.image_data||campaign.image_url;
   if(image){const img=document.createElement('img');img.src=WebStoreAPI.getAssetUrl(image);img.alt='';img.loading='lazy';img.onerror=()=>media.classList.add('no-image');media.append(img)}else media.classList.add('no-image');
   const label=document.createElement('span');label.className='sponsored-label';label.textContent='SPONSORISÉ';
   const content=document.createElement('div');content.className='sponsored-content';
   const icon=document.createElement('img');icon.className='sponsored-project-icon';icon.alt='';icon.src=p.icon_url?WebStoreAPI.getAssetUrl(p.icon_url):(p.icon_data||'');
   const details=document.createElement('div');details.className='sponsored-details';
   const name=document.createElement('h3');name.textContent=p.name||campaign.title;
   const meta=document.createElement('p');meta.textContent=`${p.type==='PWA'?'Application PWA':'Site web'} · ${p.category||'Autre'}`;
   details.append(name,meta);content.append(icon,details);
   card.append(media,label,content);card.tabIndex=0;card.setAttribute('role','link');card.setAttribute('aria-label',`Publicité : ${p.name}`);
   const open=async()=>{await WebStoreAPI.trackSponsoredEvent(campaign.id,'click');location.href=`pages/project.html?slug=${encodeURIComponent(p.slug)}`};
   card.addEventListener('click',open);card.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}});
   rail.append(card);
   const key=`webstore_sponsored_impression_${campaign.id}`;
   if(!sessionStorage.getItem(key)){sessionStorage.setItem(key,'1');WebStoreAPI.trackSponsoredEvent(campaign.id,'impression')}
  });
  if(!rail.children.length)return;
  section.append(heading,rail);
  const welcome=home.querySelector('.welcome-block');if(welcome)welcome.insertAdjacentElement('afterend',section);else home.prepend(section);
 }catch(error){console.warn('Publicités indisponibles',error)}
}
async function loadRecommendations(){const section=document.getElementById('recommendationSection'),list=document.getElementById('recommendationList');if(!section||!list)return;try{const items=await WebStoreAPI.getRecommendations();if(Array.isArray(items)&&items.length){list.replaceChildren(...items.map(buildRow));section.hidden=false}else section.hidden=true}catch(_){section.hidden=true}}
async function loadFavoriteStates(){if(!allProjects.length)return;try{const slugs=await WebStoreAPI.getFavoriteStatuses(allProjects.map(p=>p.slug));favoriteSlugs=new Set(slugs)}catch(error){console.warn('Favoris indisponibles',error)}}
function registerSW(){if(!('serviceWorker'in navigator))return;navigator.serviceWorker.register('./service-worker.js',{updateViaCache:'none'}).catch(()=>{})}
function bindSearch(){const i=document.getElementById('search'),mini=document.getElementById('miniSearch'),c=document.getElementById('clearSearch');let searchTimer=null,lastLogged='';const sync=(source,target)=>{if(!source||!target)return;target.value=source.value;target.dispatchEvent(new Event('input',{bubbles:true}))};const submitSearch=()=>{if(!i)return;const query=i.value.trim();i.blur();mini?.blur();renderProjects();if(query){document.getElementById('popularSection')?.scrollIntoView({behavior:'smooth',block:'start'})}};const onInput=()=>{if(c)c.hidden=!i.value;favoritesOnly=false;renderProjects();clearTimeout(searchTimer);const query=i.value.trim();if(query.length>=2&&query!==lastLogged){searchTimer=setTimeout(()=>{lastLogged=query;WebStoreAPI.trackActivity({type:'search',query,results_count:filtered().length})},700)}};i?.addEventListener('input',()=>{if(mini&&mini.value!==i.value)mini.value=i.value;onInput()});mini?.addEventListener('input',()=>{if(i&&i.value!==mini.value){i.value=mini.value;onInput()}});[i,mini].forEach(field=>field?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();submitSearch()}}));i?.addEventListener('change',()=>{const query=i.value.trim();if(query.length>=2&&query!==lastLogged){lastLogged=query;WebStoreAPI.trackActivity({type:'search',query,results_count:filtered().length});submitSearch()}});c?.addEventListener('click',()=>{i.value='';if(mini)mini.value='';c.hidden=true;lastLogged='';renderProjects();i.focus()})}
function bindFilters(){document.querySelectorAll('.catalog-tab[data-filter]').forEach(b=>b.addEventListener('click',()=>{favoritesOnly=false;activeFilter=b.dataset.filter;setActive(b);if(activeFilter.startsWith('category:')){const cat=categories.find(c=>c.slug===activeFilter.slice(9));if(cat)WebStoreAPI.trackActivity({type:'category',category:cat.name})}renderProjects()}));document.getElementById('favoritesNav')?.addEventListener('click',()=>{favoritesOnly=!favoritesOnly;document.getElementById('favoritesNav').classList.toggle('is-active',favoritesOnly);renderProjects();document.getElementById('popularSection').scrollIntoView({behavior:'smooth'})});document.getElementById('showAllProjects')?.addEventListener('click',()=>{favoritesOnly=false;activeFilter='all';setActive(document.querySelector('[data-filter="all"]'));renderProjects()})}
function setActive(sel){document.querySelectorAll('.catalog-tab[data-filter]').forEach(b=>b.classList.toggle('is-active',b===sel))}
function renderCategories(){const box=document.getElementById('categoryShortcuts');if(!box)return;box.replaceChildren();categories.slice(0,4).forEach(c=>{const a=document.createElement('a');a.className='category-card';a.href=`pages/categories.html?selected=${encodeURIComponent(c.slug)}`;const name=String(c.name||'').toLowerCase();const icon=name.includes('éduc')?'book':name.includes('divert')?'play':name.includes('business')?'briefcase':name.includes('outil')||name.includes('product')?'tool':'code';a.innerHTML=`<span class="category-icon">${svgIcon(icon)}</span><span>${esc(c.name)}</span>`;box.append(a)});if(!categories.length)box.innerHTML='<p class="empty-note">Aucune catégorie disponible.</p>'}
function filtered(){const search=(document.getElementById('search')?.value||'').trim().toLowerCase();return allProjects.filter(p=>{const text=[p.name,p.short_description,p.description,p.developer_name,p.category,...(Array.isArray(p.tags)?p.tags:[])].filter(Boolean).join(' ').toLowerCase();const type=activeFilter==='all'||(activeFilter==='web'&&p.type!=='PWA')||(activeFilter==='pwa'&&p.type==='PWA')||activeFilter.startsWith('category:');return text.includes(search)&&type&&(!activeFilter.startsWith('category:')||p.category_slug===activeFilter.slice(9))&&(!favoritesOnly||favoriteSlugs.has(p.slug))})}
function renderProjects(){const list=document.getElementById('projectList'),recentList=document.getElementById('recentList');if(!list)return;const items=filtered(),search=document.getElementById('search')?.value.trim()||'',normal=activeFilter==='all'&&!search&&!favoritesOnly;document.body.classList.toggle('searching-projects',!!search);const popular=[...items].sort((a,b)=>Number(b.favorites_count||0)-Number(a.favorites_count||0));const recent=[...items].sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0)).slice(0,4);document.getElementById('projectHeading').textContent=favoritesOnly?'Mes favoris':activeFilter==='web'?'Sites web':activeFilter==='pwa'?'Applications PWA':activeFilter.startsWith('category:')?'Projets de cette catégorie':search?'Résultats de recherche':'Populaires';list.replaceChildren(...popular.map(buildRow));const empty=document.getElementById('empty');empty.hidden=!!popular.length;empty.textContent=favoritesOnly?'Vous n’avez pas encore de favoris.':'Aucun projet trouvé.';recentList.replaceChildren(...recent.map(buildRow));document.getElementById('recentSection').hidden=!normal||!recent.length}
function favMarkup(p){const on=favoriteSlugs.has(p.slug);return `<button class="project-favorite ${on?'is-active':''}" type="button" aria-label="${on?'Retirer des favoris':'Ajouter aux favoris'}" aria-pressed="${on}">${svgIcon('heart')}</button>`}
function buildRow(p){const a=document.createElement('article');a.className='project-row';a.innerHTML=`<div class="project-icon" role="img" aria-label="Icône ${esc(p.name)}">${esc(initials(p.name))}</div><div class="row-details"><h3 class="project-name">${esc(p.name)}</h3><p class="project-meta"><a href="pages/developer.html?id=${p.developer_id}">${esc(p.developer_name||'Développeur')}</a></p><p class="project-meta-line"><span class="type-label ${p.type==='PWA'?'pwa':''}">${p.type==='PWA'?'PWA':'SITE WEB'}</span><span class="project-meta">${esc(p.category||'Autre')}</span></p><div class="row-bottom"><span class="favorite-count">${svgIcon('heart')} <span>${Number(p.favorites_count||0)}</span> favoris</span></div></div>${favMarkup(p)}<button class="row-open" type="button" aria-label="Voir le projet">${svgIcon('chevron')}</button>`;applyIcon(a.querySelector('.project-icon'),p);const go=()=>location.href=`pages/project.html?slug=${encodeURIComponent(p.slug)}`;a.querySelector('.project-icon').addEventListener('click',go);a.querySelector('.row-details').addEventListener('click',go);a.querySelector('.row-open').addEventListener('click',go);bindFav(a.querySelector('.project-favorite'),p,a);return a}
function bindFav(b,p,container){b.addEventListener('click',async e=>{e.stopPropagation();if(b.disabled)return;b.disabled=true;try{await WebStoreAPI.trackVisitor();const d=await WebStoreAPI.toggleFavorite(p.slug);p.favorites_count=d.favorites_count;if(d.is_favorite)favoriteSlugs.add(p.slug);else favoriteSlugs.delete(p.slug);if(favoritesOnly&&!d.is_favorite)renderProjects();else{b.classList.toggle('is-active',d.is_favorite);b.setAttribute('aria-pressed',String(d.is_favorite));b.setAttribute('aria-label',d.is_favorite?'Retirer des favoris':'Ajouter aux favoris');container.querySelectorAll('.favorite-count span').forEach(x=>x.textContent=String(d.favorites_count));}}catch(err){alert(err.message||'Impossible de mettre à jour les favoris.');}finally{b.disabled=false}})}
function showProjectError(){const e=document.getElementById('empty');e.hidden=false;e.textContent='Impossible de charger les projets. Vérifiez votre connexion puis réessayez.'}
function bindOffline(){const b=document.getElementById('offlineBanner');const u=()=>b.hidden=navigator.onLine;addEventListener('online',u);addEventListener('offline',u);u()}
function bindInstall(){const b=document.getElementById('appActionBtn');if(!b)return;const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;const update=()=>{b.hidden=!standalone()&&!deferredInstallPrompt;b.textContent=standalone()?'Partager':'Installer'};addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstallPrompt=e;update()});addEventListener('appinstalled',()=>{deferredInstallPrompt=null;update()});b.addEventListener('click',async()=>{if(deferredInstallPrompt){deferredInstallPrompt.prompt();await deferredInstallPrompt.userChoice;deferredInstallPrompt=null;update()}else if(standalone()&&navigator.share){try{await navigator.share({title:document.title,url:location.href})}catch(_){}}});update()}


// Le suivi et les recommandations ne démarrent qu'après l'acceptation explicite.
window.addEventListener('webstore:consent-accepted', async () => {
  try { await WebStoreAPI.trackVisitor(); } catch (_) {}
  await Promise.allSettled([loadRecommendations(), loadSponsoredCampaign()]);
});

window.addEventListener('webstore:public-data-updated', event => {
 const detail=event.detail||{};
 if(detail.key==='categories' && Array.isArray(detail.value)){categories=detail.value;renderCategories();}
 if(String(detail.key||'').startsWith('projects:') && Array.isArray(detail.value)){allProjects=detail.value;renderProjects();}
});

/* Compactage selon le sens du scroll, sans redimensionner le bandeau */
(()=>{const header=document.querySelector('.store-header');if(!header)return;let previous=window.scrollY,direction=0,distance=0;const threshold=48;function update(){const y=window.scrollY,delta=y-previous;previous=y;if(y<=8){direction=0;distance=0;header.classList.remove('is-compact');return;}if(Math.abs(delta)<1)return;const next=Math.sign(delta);if(next!==direction){direction=next;distance=0;}distance+=Math.abs(delta);if(distance>=threshold){header.classList.toggle('is-compact',direction>0);distance=0;}}window.addEventListener('scroll',update,{passive:true});if(window.scrollY>8)header.classList.add('is-compact');})();