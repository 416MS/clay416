const gallery=document.querySelector('#gallery');
const viewer=document.querySelector('#viewer');
let current=0;

// Use the existing player in the shared work grid.
const filmSection=document.querySelector('#film');
if(filmSection){
  const player=filmSection.querySelector('iframe');
  if(player){
    const film=document.createElement('figure');
    film.className='photo video-card';
    const cover=document.createElement('a');
    cover.className='film-cover';
    cover.href='film-01.html';
    cover.setAttribute('aria-label','Open Create a unique perfume.');
    const coverImage=document.createElement('img');
    coverImage.loading='lazy';
    coverImage.decoding='async';
    coverImage.src='https://i.ytimg.com/vi/zaw_0M2EOcA/maxresdefault.jpg';
    coverImage.alt='Create a unique perfume. by Clay_416';
    coverImage.width=1280;
    coverImage.height=720;
    cover.append(coverImage);
    const caption=document.createElement('figcaption');
    const title=document.createElement('h3');
    const link=document.createElement('a');
    link.href='film-01.html';
    link.textContent='Create a unique perfume. / Clay_416';
    link.setAttribute('aria-label','Open Create a unique perfume.');
    title.append(link);
    const credit=document.createElement('span');
    credit.className='credit';
    credit.textContent='Clay_416';
    caption.append(title,credit);
    film.append(cover,caption);
    gallery.append(film);
    const secondFilm=film.cloneNode(true);
    const secondCover=secondFilm.querySelector('.film-cover');
    secondCover.href='film-02.html';
    secondCover.removeAttribute('target');
    secondCover.removeAttribute('rel');
    secondCover.setAttribute('aria-label','Open Yonghe Temple');
    const secondImage=secondCover.querySelector('img');
    setGridImage(secondImage,'film-02-cover.png');
    secondImage.alt='Two children sitting in warm evening sunlight';
    secondImage.width=3548;
    secondImage.height=2878;
    secondFilm.id='film-02-card';
    const secondLink=secondFilm.querySelector('h3 a');
    secondLink.href='film-02.html';
    secondLink.removeAttribute('target');
    secondLink.textContent='Yonghe Temple / Clay_416';
    secondLink.setAttribute('aria-label','Open Yonghe Temple');
    gallery.append(secondFilm);
    const shichahai=secondFilm.cloneNode(true);
    shichahai.id='film-03-card';
    shichahai.querySelectorAll('a').forEach(link=>{
      link.href='film-03.html';
      link.setAttribute('aria-label','Open 什刹海');
    });
    const poster=shichahai.querySelector('img');
    setGridImage(poster,'film-03-still-01.webp',true);
    poster.alt='Drum Tower at dusk in Beijing';
    poster.width=2660;
    poster.height=2160;
    shichahai.querySelector('h3 a').innerHTML='<span lang="zh-CN">什刹海</span> / Clay_416';
    gallery.prepend(shichahai);
    filmSection.remove();
  }
}

const photoProject=document.createElement('figure');
photoProject.className='photo photo-project';
photoProject.id='photography-project-card';
const projectCover=document.createElement('a');
projectCover.className='film-cover';
projectCover.href='photography.html';
projectCover.setAttribute('aria-label','Open Blue Vinyl project');
const projectImage=document.createElement('img');
setGridImage(projectImage,photos[0].url);
projectImage.alt=photos[0].alt;
projectImage.width=1600;
projectImage.height=1067;
projectCover.append(projectImage);
const projectCaption=document.createElement('figcaption');
const projectTitle=document.createElement('h3');
const projectLink=document.createElement('a');
projectLink.href='photography.html';
projectLink.textContent='Blue Vinyl / Clay_416';
projectLink.setAttribute('aria-label','Open Blue Vinyl project');
projectTitle.append(projectLink);
const projectCredit=document.createElement('span');
projectCredit.className='credit';
projectCredit.textContent='Clay_416';
projectCaption.append(projectTitle,projectCredit);
photoProject.append(projectCover,projectCaption);
gallery.append(photoProject);
function show(index){current=(index+photos.length)%photos.length;const p=photos[current];const image=document.querySelector('#large-image');image.src=p.url;image.alt=p.alt;document.querySelector('#caption').textContent=`${p.title} — ${p.author} · ${current+1} / ${photos.length}`}
document.querySelector('.close').addEventListener('click',()=>viewer.close());
document.querySelector('.previous').addEventListener('click',()=>show(current-1));
document.querySelector('.next').addEventListener('click',()=>show(current+1));
viewer.addEventListener('close',()=>document.body.classList.remove('viewing'));
viewer.addEventListener('keydown',event=>{if(event.key==='ArrowLeft')show(current-1);if(event.key==='ArrowRight')show(current+1)});

const toggle=document.querySelector('.menu-toggle');const navigation=document.querySelector('#navigation');
function closeMenu(){toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Open menu');navigation.classList.remove('open')}
toggle.addEventListener('click',()=>{const open=toggle.getAttribute('aria-expanded')!=='true';toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Close menu':'Open menu');navigation.classList.toggle('open',open)});
navigation.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeMenu));document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()});
