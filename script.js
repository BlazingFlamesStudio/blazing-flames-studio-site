
(() => {
  'use strict';
  const fallback = typeof AMV_VIDEOS !== 'undefined' ? AMV_VIDEOS : [];
  const container = document.getElementById('carousel-sections');
  const idPattern = /^[a-zA-Z0-9_-]{11}$/;
  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
  let videos = fallback.filter(v => idPattern.test(v.id));
  let activeFilter = 'all';
  // Exactly the same explicit AMV title rule used by the Finder and channel sync.
  const isAMV = v => /(?:\bAMV\b|AMV\/GMV|AMVGMV)/i.test(String(v?.title || ''));

  // Silver Palace and Cinderella title markers form one studio universe.
  const isSilverVideo = v => /\b(?:silver[\s-]*palace|cinderella)\b/i.test(String(v?.title||''));

  function normalize(items) {
    const seen = new Set();
    return (Array.isArray(items) ? items : []).filter(v => {
      if (!v || !idPattern.test(v.id) || seen.has(v.id)) return false;
      seen.add(v.id); return true;
    }).map(v => {
      const silver = isAMV(v) && isSilverVideo(v);
      return {
        ...v, title: String(v.title || 'Untitled AMV'), year: String(v.year || ''),
        game: silver ? 'Silver Palace' : String(v.game || 'Other Worlds'),
        tag: String(v.tag || 'AMV / GMV'),
        category: silver ? 'silver' : ['genshin','hsr','wuwa','silver','other'].includes(v.category) ? v.category : 'other',
        publishedAt: String(v.publishedAt || '')
      };
    });
  }
  // Include only titles explicitly identifying Wuthering Waves or WuWa.
  function isWuwaVideo(v) {
    return /\b(?:wuthering[\s-]*waves|wuwa)\b/i.test(String(v?.title || '')+' '+String(v?.game || ''));
  }
  function isSilverPlaylist(playlist) {
    return playlist?.category==='silver' || isSilverVideo({title:playlist?.title});
  }
  function isWuwaPlaylist(playlist) {
    return playlist?.category === 'wuwa' || /\b(?:wuthering[\s-]*waves|wuwa)\b/i.test(String(playlist?.title || ''));
  }
  // Trust the owner's curated Wuthering Waves playlist, INCLUDING song-only titles.
  // Fall back to explicitly labeled video titles only before playlist sync.
  function wuwaCollection(items, playlistData) {
    const lists=(Array.isArray(playlistData)?playlistData:[]).filter(isWuwaPlaylist);
    const byId=new Map(items.map(v=>[v.id,v]));
    const result=new Map();
    for(const playlist of lists) {
      for(const id of (Array.isArray(playlist.videoIds)?playlist.videoIds:[])) {
        if(byId.has(id))result.set(id,byId.get(id));
      }
    }
    // Curated playlist contains verified song-only edits; also include newer
    // WuWa AMVs discovered from the channel uploads feed outside that playlist.
    for(const v of items) {
      if(isWuwaVideo(v) && isAMV(v))result.set(v.id,v);
    }
    return [...result.values()].sort((a,b)=>(b.publishedAt||'').localeCompare(a.publishedAt||''));
  }
  function card(v, index, total) {
    const id = escapeHTML(v.id);
    return '<article class="amv-card"><button class="card-watch" type="button" data-video="'+id+'" aria-label="Play '+escapeHTML(v.title)+'"><span class="card-image"><img src="https://i.ytimg.com/vi/'+id+'/hqdefault.jpg" alt="'+escapeHTML(v.title)+' thumbnail" loading="lazy"><span class="card-index">'+String(index+1).padStart(2,'0')+' / '+String(total).padStart(2,'0')+'</span><span class="card-play">▶</span></span><span class="card-meta"><span class="game">'+escapeHTML(v.game)+'</span><span class="year">'+escapeHTML(v.year)+'</span></span><span class="card-title">'+escapeHTML(v.title)+'</span><span class="card-tag">'+escapeHTML(v.tag)+'</span></button></article>';
  }
  function applyFilter() {
    if (!container) return;
    container.querySelectorAll('.carousel-block').forEach(section => {
      section.hidden = activeFilter === 'all'
        ? section.dataset.filterOnly === 'true'
        : section.dataset.category !== activeFilter;
    });
    document.querySelectorAll('[data-filter]').forEach(btn => {
      const active = btn.dataset.filter === activeFilter;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }
  const playlistIdPattern = /^[a-zA-Z0-9_-]{10,50}$/;

  // Actual playlist identities drive the visual worlds, without a separate thumbnail gallery.
  function playlistIdentity(playlist) {
    const name = String(playlist?.title || '').toLowerCase();
    if (/amv\s*wars|abyss\s*wars/.test(name)) return {theme:'wars',symbol:'⚔',overline:'THE ARENA',phrase:'THE BATTLE IS THE EDIT'};
    if (/partnership|collab/.test(name)) return {theme:'partners',symbol:'◇',overline:'CREATIVE ALLIANCES',phrase:'BETTER WORLDS TOGETHER'};
    if (/genshin|teyvat/.test(name)) return {theme:'genshin',symbol:'✧',overline:'ELEMENTAL LEGENDS',phrase:'STORIES BORN IN TEYVAT'};
    if (/honkai|star\s*rail|hsr/.test(name)) return {theme:'hsr',symbol:'✦',overline:'BEYOND THE STARS',phrase:'A JOURNEY WITHOUT END'};
    if (/fire\s*emblem/.test(name)) return {theme:'emblem',symbol:'♜',overline:'LEGENDS OF VALOR',phrase:'FATE IS WRITTEN IN FIRE'};
    if (/wuthering\s*waves|wuwa/.test(name)) return {theme:'wuwa',symbol:'〰',overline:'THE RESONANCE',phrase:'HEAR THE WAVES'};
    if (/vox\s*machina/.test(name)) return {theme:'vox',symbol:'✺',overline:'OTHER REALMS',phrase:'ANOTHER STORY UNFOLDS'};
    return {theme:'multiverse',symbol:'✶',overline:'THE MULTIVERSE',phrase:'EVERY WORLD HAS A SONG'};
  }
  let spotlight = [];
  let spotlightIndex = 0;
  function setSpotlight(index) {
    if (!spotlight.length) return;
    spotlightIndex = (index + spotlight.length) % spotlight.length;
    const selected = spotlight[spotlightIndex];
    const title = document.getElementById('spotlight-title');
    const series = document.getElementById('spotlight-series');
    const button = document.getElementById('spotlight-play');
    const number = document.getElementById('spotlight-number');
    const total = document.getElementById('spotlight-total');
    if (title) title.textContent = selected.title;
    if (series) series.textContent = selected.game + ' · AMV / GMV';
    if (button) { button.dataset.video = selected.id; button.setAttribute('aria-label', 'Watch '+selected.title); }
    if (number) number.textContent = String(spotlightIndex+1).padStart(2,'0');
    if (total) total.textContent = String(spotlight.length).padStart(2,'0');
  }
  function updateSpotlight(items) {
    const featured = items.filter(v=>v.featured);
    const known = new Set(featured.map(v=>v.id));
    const recent = [...items].sort((a,b)=>(b.publishedAt||'').localeCompare(a.publishedAt||''))
      .filter(v=> /\b(?:AMV|GMV|CMV|MMV|MV)\b/i.test(v.title) &&
        !/\b(?:reaction|trailer|gameplay|tutorial|livestream|guide)\b/i.test(v.title) && !known.has(v.id));
    spotlight = [...featured,...recent].filter(v=>idPattern.test(v.id)).slice(0,5);
    if (!spotlight.length) spotlight = items.filter(v=>idPattern.test(v.id)).slice(0,5);
    setSpotlight(0);
  }
  function updatePortalCounts(playlists, items) {
    const byPlaylist = new Map((Array.isArray(playlists)?playlists:[]).map(p=>[p.id,p]));
    document.querySelectorAll('[data-portal-playlist]').forEach(card=>{
      const playlist=byPlaylist.get(card.dataset.portalPlaylist);
      const count=card.querySelector('[data-portal-count]');
      if (playlist && count) count.textContent=playlist.videoIds.length.toLocaleString()+' EDITS · ENTER ↗';
    });
    const wuwaCount=wuwaCollection(Array.isArray(items)?items:[],playlists).length;
    document.querySelectorAll('[data-portal-collection="wuwa"]').forEach(card=>{
      const count=card.querySelector('[data-portal-count]');
      if (count) count.textContent=wuwaCount ? wuwaCount.toLocaleString()+' EDIT'+(wuwaCount===1?'':'S')+' · ENTER ↗' : 'MORE EDITS COMING SOON';
    });
    const silverCount=(Array.isArray(items)?items:[]).filter(v=>isAMV(v)&& (v.category==='silver'||isSilverVideo(v))).length;
    document.querySelectorAll('[data-portal-collection="silver"]').forEach(card=>{
      const count=card.querySelector('[data-portal-count]');
      if(count)count.textContent=silverCount?silverCount.toLocaleString()+' EDIT'+(silverCount===1?'':'S')+' · ENTER ↗':'MORE EDITS COMING SOON';
    });
  }

  function render(items, playlistData = []) {
    if (!container) return;
    videos = normalize(items);
    updateSpotlight(videos);
    updatePortalCounts(playlistData, videos);
    const byId = new Map(videos.map(v => [v.id, v]));
    const newest = [...videos].sort((a,b) => (b.publishedAt||'').localeCompare(a.publishedAt||''));
    const newestAMVs = newest.filter(isAMV);
    const sections = [];
    const hasPlaylists = Array.isArray(playlistData) && playlistData.length > 0;

    if (hasPlaylists) {
      // Use the complete saved playlist membership, not a slice of 24 or 50.
      const featured = videos.filter(v => v.featured);
      if (featured.length) {
        sections.push({key:'featured',category:'all',overline:'IN THE SPOTLIGHT',title:'Featured AMVs',sub:'A handpicked introduction to the studio.',entries:featured});
      }
      for (const p of playlistData) {
        if (!p || !playlistIdPattern.test(p.id) || !Array.isArray(p.videoIds)) continue;
        if (isWuwaPlaylist(p) || isSilverPlaylist(p)) continue; // Dedicated universe shelves avoid duplicate playlist sections.
        const entries = p.videoIds.map(id => byId.get(id)).filter(Boolean);
        if (!entries.length) continue;
        sections.push({
          key:p.id,
          category:['genshin','hsr','wuwa','silver','other'].includes(p.category)?p.category:'other',
          overline:'YOUTUBE PLAYLIST',
          title:String(p.title || 'AMV Playlist'),
          sub:entries.length.toLocaleString()+' videos in playlist order',
          entries,
          playlistId:p.id
        });
      }
      const wuwaLists=playlistData.filter(isWuwaPlaylist);
      const wuwaEdits=wuwaCollection(newest,playlistData);
      if (wuwaEdits.length) {
        sections.push({
          key:'wuwa',category:'wuwa',overline:'THE RESONANCE',title:'Wuthering Waves',
          sub:wuwaLists.length
            ? wuwaEdits.length.toLocaleString()+' AMVs from the official Wuthering Waves playlist'
            : 'WuWa edits identified by video title · awaiting the dedicated playlist sync',
          entries:wuwaEdits,
          linkPlaylistId:wuwaLists.find(p=>playlistIdPattern.test(p.id))?.id || ''
        });
      }
      const silverEdits=newestAMVs.filter(v=>v.category==='silver');
      if(silverEdits.length) {
        sections.push({
          key:'silver',category:'silver',overline:'THE SILVER COURT',title:'Silver Palace',
          sub:silverEdits.length.toLocaleString()+' Silver Palace & Cinderella AMVs from the studio',
          entries:silverEdits
        });
      }
      // The main Latest AMVs shelf must not mix in unrelated reactions/VODs.
      if (newestAMVs.length) {
        sections.unshift({key:'latest',category:'all',overline:'FRESH FROM YOUTUBE',
          title:'Latest AMVs',sub:'AMV-titled channel uploads and curated edits, newest first.',
          entries:newestAMVs});
      }
      // These shelves appear only when filtering to a single game, ensuring
      // newly recovered uploads are discoverable outside the curated playlists.
      for(const [category,label] of Object.entries({
        genshin:'Genshin Impact',hsr:'Honkai: Star Rail',other:'Other Worlds'
      })) {
        const recent=newestAMVs.filter(v=>v.category===category);
        if(recent.length) {
          sections.push({key:'recent-'+category,category,filterOnly:true,
            overline:'LATEST CHANNEL AMVS',title:'Recent '+label+' AMVs',
            sub:recent.length.toLocaleString()+' edits indexed across playlists and uploads.',
            entries:recent});
        }
      }
    } else {
      // Before the first successful playlist sync, keep the existing AMV categories working.
      sections.push(
        {key:'latest',category:'all',overline:'JUST DROPPED',title:'Latest AMVs',sub:'Fresh from YouTube.',entries:newest.filter(v=>v.publishedAt)},
        {key:'featured',category:'all',overline:'IN THE SPOTLIGHT',title:'Featured AMVs',sub:'A handpicked introduction to the studio.',entries:videos.filter(v=>v.featured)},
        {key:'genshin',category:'genshin',overline:'TEYVAT',title:'Genshin Impact',sub:'Legendary adventures from Teyvat.',entries:newest.filter(v=>v.category==='genshin')},
        {key:'hsr',category:'hsr',overline:'ASTRAL EXPRESS',title:'Honkai: Star Rail',sub:'Edits across the stars.',entries:newest.filter(v=>v.category==='hsr')},
        {key:'wuwa',category:'wuwa',overline:'THE RESONANCE',title:'Wuthering Waves',sub:'Edits from Solaris-3 and beyond.',entries:wuwaCollection(newest,[])},
        {key:'silver',category:'silver',overline:'THE SILVER COURT',title:'Silver Palace',sub:'Silver Palace and Cinderella edits.',entries:newest.filter(v=>v.category==='silver' && isAMV(v))},
        {key:'other',category:'other',overline:'THE MULTIVERSE',title:'Other Worlds',sub:'Zenless Zone Zero and beyond.',entries:newest.filter(v=>v.category==='other' && !isWuwaVideo(v))}
      );
    }
    container.replaceChildren();
    sections.filter(s => s.entries.length).forEach((sectionData,i) => {
      const {category,overline,title,sub,entries,playlistId,linkPlaylistId} = sectionData;
      const identity = playlistId ? playlistIdentity(sectionData)
        : sectionData.key==='wuwa' ? {theme:'wuwa',symbol:'〰',overline:'THE RESONANCE',phrase:'HEAR THE WAVES'}
        : sectionData.key==='silver' ? {theme:'silver',symbol:'♢',overline:'THE SILVER COURT',phrase:'A NEW STORY AWAKENS'}
        : {theme:sectionData.key==='featured'?'featured':'recent',symbol:'✦',overline:overline,phrase:sectionData.key==='featured'?'HANDPICKED STORIES':'NEW FROM THE STUDIO'};
      const section = document.createElement('section');
      section.className = 'carousel-block stage-'+identity.theme;
      section.dataset.category = category;
      if(sectionData.filterOnly)section.dataset.filterOnly = 'true';
      section.dataset.world = identity.theme;
      section.id = playlistId ? 'playlist-'+playlistId : 'collection-'+sectionData.key;
      section.setAttribute('aria-label',title+' carousel');
      const playlistLinkId=playlistId||linkPlaylistId;
      const link = playlistLinkId && playlistIdPattern.test(playlistLinkId)
        ? '<a class="carousel-playlist-link" href="https://www.youtube.com/playlist?list='+encodeURIComponent(playlistLinkId)+'" target="_blank" rel="noopener noreferrer">Open full playlist on YouTube ↗</a>'
        : '';
      section.innerHTML = '<span class="stage-ambient-mark" aria-hidden="true">'+escapeHTML(identity.symbol)+'</span>'+
        '<div class="carousel-heading"><div class="carousel-heading-copy"><div class="stage-topline"><span class="stage-topline-symbol" aria-hidden="true">'+escapeHTML(identity.symbol)+'</span><span>'+String(i+1).padStart(2,'0')+' / '+escapeHTML(identity.overline)+'</span><span class="stage-topline-rule"></span><span class="stage-phrase">'+escapeHTML(identity.phrase)+'</span></div><h3>'+escapeHTML(title)+'</h3><div class="carousel-subtitle">'+escapeHTML(sub)+'</div>'+link+'</div><div class="carousel-arrows"><button class="arrow-button arrow-prev" type="button" aria-label="Scroll '+escapeHTML(title)+' left">←</button><button class="arrow-button arrow-next" type="button" aria-label="Scroll '+escapeHTML(title)+' right">→</button></div></div><div class="carousel-track" tabindex="0" role="group" aria-label="'+escapeHTML(title)+' videos"></div>';
      container.append(section);
      const track = section.querySelector('.carousel-track');
      const prev = section.querySelector('.arrow-prev'), next = section.querySelector('.arrow-next');
      let rendered = 0;
      const BATCH = 32;
      const append = () => {
        if (rendered >= entries.length) return;
        const batch = entries.slice(rendered,rendered+BATCH);
        track.insertAdjacentHTML('beforeend',batch.map((v,j)=>card(v,rendered+j,entries.length)).join(''));
        rendered += batch.length;
      };
      const arrows = () => {
        const end = Math.max(0,track.scrollWidth-track.clientWidth);
        prev.disabled = track.scrollLeft <= 2;
        next.disabled = rendered >= entries.length && (end <= 2 || track.scrollLeft >= end-2);
      };
      const maybeAppend = () => {
        if (rendered < entries.length && track.scrollWidth-track.clientWidth-track.scrollLeft < track.clientWidth * 1.5) append();
        arrows();
      };
      const move = dir => {
        if(dir>0) maybeAppend();
        const width=track.querySelector('.amv-card')?.getBoundingClientRect().width || 270;
        track.scrollBy({left:dir*(width+19)*2,behavior:'smooth'});
        requestAnimationFrame(maybeAppend);
      };
      append();
      prev.addEventListener('click',()=>move(-1));
      next.addEventListener('click',()=>move(1));
      track.addEventListener('scroll',maybeAppend,{passive:true});
      if('ResizeObserver' in window) new ResizeObserver(maybeAppend).observe(track);
      requestAnimationFrame(maybeAppend);
    });
    applyFilter();
  }
  if(container){
    render(fallback);
    document.querySelectorAll('[data-filter]').forEach(btn=>btn.addEventListener('click',()=>{activeFilter=btn.dataset.filter;applyFilter();}));
    document.querySelectorAll('[data-portal-collection]').forEach(portal=>{
      portal.addEventListener('click',event=>{
        if(activeFilter!=='all'){activeFilter='all';applyFilter();}
        const category=portal.dataset.portalCollection;
        if(!['wuwa','silver'].includes(category))return;
        const target=document.getElementById('collection-'+category);
        if(!target){
          event.preventDefault();
          document.getElementById('amvs')?.scrollIntoView({behavior:'smooth'});
        }
      });
    });
    document.querySelectorAll('[data-portal-playlist]').forEach(portal=>{
      portal.addEventListener('click',event=>{
        if(activeFilter!=='all') {activeFilter='all';applyFilter();}
        const target = document.getElementById('playlist-'+portal.dataset.portalPlaylist);
        if(!target) {
          event.preventDefault();
          document.getElementById('amvs')?.scrollIntoView({behavior:'smooth'});
        }
      });
    });
    document.getElementById('spotlight-prev')?.addEventListener('click',()=>setSpotlight(spotlightIndex-1));
    document.getElementById('spotlight-next')?.addEventListener('click',()=>setSpotlight(spotlightIndex+1));

    fetch('videos.json',{cache:'no-store'})
      .then(r=>{if(!r.ok)throw Error('Catalog missing');return r.json();})
      .then(data=>{
        if(!Array.isArray(data.videos)||!data.videos.length)return;
        render(data.videos,data.playlists||[]);
        const status=document.getElementById('catalog-status');
        if(status&&data.updatedAt){
          const count=Array.isArray(data.playlists)?data.playlists.length:0;
          status.textContent=(count?count+' complete YouTube playlists':'YouTube AMV library')+
            ' · '+data.videos.filter(isAMV).length.toLocaleString()+' AMV titles indexed'+
            ' · catalog updated '+new Date(data.updatedAt).toLocaleDateString();
          fetch('catalog-health.json',{cache:'no-store'})
            .then(r=>r.ok?r.json():null)
            .then(health=>{
              if(health?.status==='ok' && health.checkedAt) {
                status.textContent=(count?count+' curated playlists':'YouTube AMV library')+
                  ' · '+health.amvTitleMatches.toLocaleString()+' AMVs indexed'+
                  ' · checked '+new Date(health.checkedAt).toLocaleString();
              }
            }).catch(()=>{});
        }
      })
      .catch(()=>{ /* Keep the offline starter cards while the first sync is pending. */ });
  }
  const dialog=document.getElementById('video-modal'),frame=document.getElementById('video-frame'),title=document.getElementById('modal-title'),link=document.getElementById('modal-youtube');
  if(dialog&&frame&&title&&link){
    document.addEventListener('click',event=>{
      const btn=event.target.closest('[data-video]');if(!btn||!idPattern.test(btn.dataset.video))return;
      const id=btn.dataset.video,video=videos.find(v=>v.id===id)||fallback.find(v=>v.id===id);
      title.textContent=video?.title||'AMV';link.href='https://www.youtube.com/watch?v='+encodeURIComponent(id);
      frame.innerHTML='<iframe src="https://www.youtube-nocookie.com/embed/'+encodeURIComponent(id)+'?autoplay=1&rel=0" title="'+escapeHTML(title.textContent)+' video" allow="accelerometer;autoplay;encrypted-media;gyroscope;picture-in-picture;web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>';
      dialog.showModal();
    });
    const close=()=>{if(dialog.open)dialog.close();};
    dialog.querySelector('.modal-close').addEventListener('click',close);
    dialog.addEventListener('click',e=>{if(e.target===dialog)close();});
    dialog.addEventListener('close',()=>frame.replaceChildren());
  }
  const toggle=document.querySelector('.mobile-toggle'),menu=document.getElementById('mobile-nav');
  if(toggle&&menu){
    const close=()=>{menu.hidden=true;toggle.setAttribute('aria-expanded','false');};
    toggle.addEventListener('click',()=>{menu.hidden=!menu.hidden;toggle.setAttribute('aria-expanded',String(!menu.hidden));});
    menu.querySelectorAll('a').forEach(a=>a.addEventListener('click',close));
    addEventListener('resize',()=>{if(innerWidth>1240)close();});
  }
  document.querySelectorAll('.current-year').forEach(el=>el.textContent=String(new Date().getFullYear()));
})();