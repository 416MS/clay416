const photos = [
  {title:'Blue Orbit',alt:'Abstract blue close-up of a record and its grooves',author:'Clay_416',source:'#',url:'photo-01.jpg'},
  {title:'Blue Edge',alt:'A blue circular edge crossing a pale background',author:'Clay_416',source:'#',url:'photo-02.jpg'},
  {title:'Cyan Arc',alt:'A luminous cyan arc against deep blue',author:'Clay_416',source:'#',url:'photo-03.jpg'},
  {title:'Soft Focus',alt:'A soft blue textured surface and curved edge',author:'Clay_416',source:'#',url:'photo-04.jpg'},
  {title:'Signal',alt:'A dark camera detail with a bright circular light',author:'Clay_416',source:'#',url:'photo-05.jpg'},
  {title:'Transparent Forms',alt:'A translucent object with repeating geometric details',author:'Clay_416',source:'#',url:'photo-06.jpg'},
  {title:'Afterimage',alt:'A dark textured object with reflective controls',author:'Clay_416',source:'#',url:'photo-07.jpg'},
  {title:'Blue Texture I',alt:'Fine horizontal grooves across a blue record',author:'Clay_416',source:'#',url:'photo-08.jpg'},
  {title:'Blue Texture II',alt:'Diagonal grooves across a blue record',author:'Clay_416',source:'#',url:'photo-09.jpg'}
];

function setGridImage(image, source, priority = false, format = 'webp') {
  const name = source.replace(/\.[^.]+$/, '.' + format);
  image.loading = priority ? 'eager' : 'lazy';
  image.fetchPriority = priority ? 'high' : 'auto';
  image.decoding = 'async';
  image.sizes = '(max-width: 767px) 94vw, 30vw';
  image.srcset = 'web/720/' + name + ' 720w, web/1280/' + name + ' 1280w';
  image.src = 'web/720/' + name;
}
