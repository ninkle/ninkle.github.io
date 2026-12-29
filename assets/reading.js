// The local editor embeds the same shelf at /preview. Only rewrite public URLs.
if (location.protocol === 'https:' && /^\/reading(?:\.html)?$/.test(location.pathname)) {
  document.querySelector('header .back').href = '/';
  if (location.pathname === '/reading.html') {
    history.replaceState(history.state, '', '/reading' + location.search + location.hash);
  }
}

// Six shelves of three bays. Measurements use a 108 × 96 bay, in spine widths
// and heights rather than pixels. Groups share an angle so leaning books touch.
// Tuple format: reading id, thickness, height, optional jacket colour.
const bays = [
  [
    { books:[[111,9,87],[89,7,88],[92,11,81],[10,12,90],[56,9,86]] },
    { angle:-19, books:[[37,7,84],[15,14,85]] }
  ],
  [
    { books:[[93,6,89],[1,11,83,'d87443'],[43,9,83],[86,9,84,'697da7'],[30,10,78,'88a06a']] },
    { angle:-27, books:[[33,12,78]] }
  ],
  [
    { books:[[54,15,90,'cb5233'],[69,12,88],[96,16,90,'f2ebd8'],[94,11,86],[38,16,89],[39,7,76,'fbede4'],[95,10,84,'ae3936'],[45,5,83,'f1e6d2']] }
  ],
  [
    { books:[[9,10,80],[59,12,78],[5,11,89],[47,7,76],[7,10,84],[3,7,80]] },
    { angle:-19, books:[[28,8,79]] }
  ],
  [
    { angle:19, books:[[73,6,80],[49,10,83,'ddddc9'],[11,9,82],[81,16,85,'b04c2a'],[61,8,84,'393638']] },
    { books:[[84,19,91]] }
  ],
  [
    { stack:true, align:'end', books:[[78,16,94],[16,16,95],[52,14,92],[100,9,87,'6089ad']] }
  ],
  [
    { books:[[8,10,88],[21,11,90],[13,15,92],[0,9,84,'c5d457'],[29,17,88]] },
    { angle:-17, books:[[64,7,78]] }
  ],
  [
    { stack:true, books:[[46,16,96],[25,10,91],[63,13,89],[102,7,90],[19,8,86],[17,10,87]] }
  ],
  [
    { angle:17, books:[[77,11,85,'75afb4']] },
    { books:[[79,9,83],[75,8,81],[67,8,73],[27,8,79],[80,17,88],[62,12,84,'e8d6b6']] }
  ],
  [
    { stack:true, books:[[31,13,95,'b74829'],[44,9,91,'ed8030'],[50,10,94],[41,7,85]] }
  ],
  [
    { books:[[91,8,74,'ead5be'],[4,8,81],[20,16,90,'c64b75'],[34,9,85]] },
    { angle:-22, books:[[82,16,86],[60,7,85]] }
  ],
  [
    { angle:31, books:[[83,14,79],[22,11,80]] },
    { books:[[66,9,83],[2,14,85],[12,8,80]] }
  ],
  [
    { books:[[72,9,80,'c96040'],[58,6,75],[65,9,79],[14,8,84],[48,7,85],[87,6,80,'e4ba43']] },
    { angle:-30, books:[[74,6,74]] }
  ],
  [
    { books:[[51,13,89,'69774a'],[40,14,90,'dfdcce']] },
    { angle:-28, books:[[36,8,80,'da8843'],[53,8,80,'e89754'],[57,12,83,'cd7735']] }
  ],
  [
    { stack:true, align:'end', books:[[99,11,99],[42,13,96],[90,9,91],[32,8,89,'e0ca61']] }
  ],
  [
    { stack:true, books:[[68,10,94],[23,9,93],[76,9,91],[18,12,96],[85,13,88]] }
  ],
  [
    { angle:14, books:[[26,15,88,'b1ab52']] },
    { books:[[6,14,86],[71,13,89],[35,13,88,'465e43'],[97,6,82,'ebd277'],[55,10,85]] }
  ],
  [
    { books:[[103,8,80],[88,7,80],[24,12,85],[70,9,83]] },
    { angle:-40, books:[[101,7,84,"ebe9de"]] }
  ]
];
const $ = selector => document.querySelector(selector);
const catalog = $('#catalog');
const shelf = $('#shelf');
const authors = $('#authors');
const details = $('#details');
const mode = $('#mode');
const mobile = matchMedia('(max-width: 600px), (max-width: 840px) and (hover: none)');
const records = Array.from(catalog.children, item => {
  const {id, color, year, cover, pages, ink, aspect} = item.dataset;
  const link = item.querySelector('a');
  return {
    id: Number(id), previousId: item.dataset.previousId, year, color, ink, aspect: Number(aspect), pages: Number(pages), title: link.textContent, href: link.href,
    author: item.querySelector('span').textContent,
    quote: item.querySelector('blockquote'),
    image: /^\d+$/.test(cover) && cover !== '45' ? 'assets/covers/' + cover + '.webp' : ''
  };
}).sort((a,b)=>a.id-b.id);
const booksById = new Map(records.map(book => [book.id, book]));
const years = [...new Set(records.map(book => book.year))].sort((a,b)=>b-a);
let selected = '', current, available, pinned = false, byAuthor = false;

// Keep the full credit (including translators) in the reading margin.
const surnames = new Map([
  ['Gabriel García Márquez','García Márquez'],
  ['Adolfo Bioy Casares','Bioy Casares'],
  ['Hervé Le Tellier','Le Tellier'],
  ['Laurens van der Post','van der Post']
]);
function sortName(credit) {
  const first = credit.replace(/^Edited by /,'').split(' and ')[0];
  return surnames.get(first) || first.split(' ').at(-1);
}

function authorIndex(books) {
  const groups = new Map();
  for (const book of books) {
    const name = book.author.replace(/ \(.*\)$/, '');
    if (!groups.has(name)) groups.set(name, new Map());
    const works = groups.get(name);
    // Fold punctuation variants such as “Non-Existent” and “Nonexistent”.
    const key = book.title.toLowerCase().replace(/[-’']/g,'');
    if (!works.has(key)) works.set(key, []);
    works.get(key).push(book);
  }
  const compare = new Intl.Collator('en', {sensitivity:'base'}).compare;
  const names = [...groups.keys()].sort((a,b)=>compare(sortName(a),sortName(b)) || compare(a,b));
  const ordered = [];
  authors.replaceChildren();
  for (const name of names) {
    const section = document.createElement('section');
    const heading = document.createElement('h2');
    heading.textContent = name;
    const list = document.createElement('ul');
    const titles = [...groups.get(name).values()].sort((a,b)=>compare(a[0].title,b[0].title));
    for (const readings of titles) {
      const row = document.createElement('li');
      for (const [i,book] of readings.entries()) {
        const button = document.createElement('button');
        button.setAttribute('aria-label', book.title+', '+name+', '+book.year);
        if (!i) {
          const title = document.createElement('span');
          title.textContent = book.title;
          button.append(title);
        }
        const year = document.createElement('time');
        year.textContent = book.year;
        button.append(year);
        book.entry = button;
        bindBook(button,book);
        row.append(button);
        ordered.push(book);
      }
      list.append(row);
    }
    section.append(heading,list);
    authors.append(section);
  }
  return ordered;
}

// The shelf uses a 324 × 576 coordinate system. The artwork and hit areas scale together.
function jacket(book) {
  if (!book.image) {
    const journal = document.createElement('span');
    journal.className = 'journal';
    if (book.id===45) {
      journal.innerHTML = 'e-flux<br>Journal<br>#46<br><br>Maximum<br>Jailbreak';
    } else {
      journal.classList.add('plain');
      journal.style.borderColor=book.color;
      journal.textContent=book.title;
    }
    return journal;
  }
  const img = new Image();
  img.src = book.image;
  img.alt = '';
  img.draggable = false;
  return img;
}

// Stable material variation, including for different editions of repeat reads.
function randomSource(seed) {
  let n = seed;
  return () => {
    n = (Math.imul(n,1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

function spine(book, w, h, color) {
  const {id, author, title} = book;
  const rand = randomSource(1491 + 7919 * id);
  const [r,g,b] = color.slice(1).match(/../g).map(n=>parseInt(n,16));
  const pale = .3*r+.6*g+.1*b > 154;
  const ink = pale ? ['#312e28','#353b4d','#51312d'][id%3] : ['#fff9e7','#fff8f1','#f8e2b7'][id%3];
  const accent = pale ? ['#b84429','#345e68','#1c2021'][id%3] : '#f6edcf';
  const pattern = Math.floor(rand()*11);
  const mid=w/2;
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 '+w+' '+h);
  svg.setAttribute('preserveAspectRatio','none');
  svg.setAttribute('aria-hidden','true');
  function draw(tag,attrs,text='') {
    const el=document.createElementNS(ns,tag);
    for (const [key,value] of Object.entries(attrs)) el.setAttribute(key,value);
    el.textContent=text;
    svg.append(el);
  }
  const band = (y,height,fill) => draw('rect',{y,width:w,height,fill});
  const line = (text,x,center,size,maxWidth,font,fill,bold=false) => {
    draw('text',{x,y:-center+size*.34,transform:'rotate(90)',fill,
      'font-family':font, 'font-size':size, 'font-weight':bold?700:400,
      textLength:Math.min(maxWidth, text.length*size*.54),lengthAdjust:'spacingAndGlyphs'},text);
  };
  const main=title.split(':')[0];
  const surname=author.split(' (')[0].split(' ').pop();
  if (book.ink && book.image) {
    // Continue the artwork at the hinge onto the spine, beneath the type.
    band(0,h,color);
    draw('image',{href:book.image,x:0,y:0,width:w,height:h,opacity:.48,preserveAspectRatio:'xMinYMid slice'});
    const size=Math.min(w*.64,5.2);
    const credit=Math.min(h*.24, Math.max(10,surname.length*2.1));
    line(main,4,mid,size,h-credit-14,'Georgia',book.ink,true);
    line(surname.toUpperCase(),h-credit-6,mid,Math.min(3.5,w*.44),credit,'Arial',book.ink,true);
    band(h-3,.45,book.ink);
    return svg;
  }
  const font = ['Georgia','Arial','Times New Roman','Helvetica Neue','Baskerville','Arial'][Math.floor(rand()*6)];
  const label=rand()>.5 ? main.toUpperCase() : main;
  const scale=Math.min(w*.66, 3.9+rand()*2.8);
  let start=4+rand()*4, end=h-11;
  if (pattern===1 || pattern===7) {
    const tall=pattern===1;
    const offset=tall ? 0 : h*.65;
    const length=tall ? 15 : h*.22;
    if (tall) start=length+3; else end=offset-2;
    if (book.image) {
      draw('image',{href:book.image, x:0,y:offset,width:w,height:length,preserveAspectRatio:'xMidYMid slice'});
    }
  } else if (pattern===2) {
    band(3,.45,ink); band(4,.25,ink);
    band(h-11,.5,ink); band(h-10,.25,ink);
    start=8;end=h-14;
  } else if (pattern===4 || pattern===9) {
    const y=h*(.77+.09*rand());
    band(y,7,pale?'#bb482b':'#f4d88c');
    band(y+7,.55,ink);
    line(surname.toUpperCase(),y+.6,mid,2.3,5.8,'Arial',pale?'#fff':'#271f11');
    end=y-2;
  } else if (pattern===6) {
    band(0,11,pale?'#423731':'#f9f0da');
    line(surname,1,mid,3.1,9,'Georgia',pale?'#fff8ee':'#292520');
    start=14;
  }
  const length=end-start;
  if (w>=12 && pattern!==4 && pattern!==9) {
    line(label,start,w*.34,Math.min(scale,w*.46),length,font,ink,rand()>.45);
    line(author.toUpperCase(),start,w*.74,Math.min(3.3,w*.25),length,'Arial',accent,rand()>.6);
  } else if (pattern===0 || pattern===3 || pattern===8) {
    line(surname.toUpperCase(),start,mid,scale*.69,length*.29,'Arial',accent,true);
    line(main,start+length*.33,mid,scale,length*.67,font,ink,rand()>.45);
  } else {
    const offset=rand()*Math.max(0,length-label.length*scale*.54);
    line(label,start+offset,mid,scale,length-offset,font,ink,rand()>.57);
  }
  // Small, varied printer's marks and the occasional unprinted spine.
  const y=h-4.5-rand()*2;
  if (pattern%4===1) {
    draw('circle',{cx:mid,cy:y,r:Math.min(1.75,w/4),stroke:ink,'stroke-width':.42,fill:'none'});
    line('P',y-.95,mid,2.4,2,'Georgia',ink,true);
  } else if (pattern%4===2) {
    for(let i=-1;i<=1;i++) draw('rect',{x:mid+i-.25,y:y-1.6,width:.55,height:2.8+rand(),fill:ink});
  } else if (pattern%4===3) {
    line(['NY','folio','press','books','ÉD.'][id%5],h-8,mid,2.45,6,'Arial',ink,true);
  }
  return svg;
}

function place(bay, tuple, x, bottom, angle, exposed) {
  const [id,w,h,tint] = tuple;
  const book = booksById.get(id);
  const color = tint ? '#'+tint : book.color;
  const rand = randomSource(id*1663+917);
  const button = document.createElement('button');
  button.className = 'book';
  if (angle===90) button.classList.add('flat');
  button.setAttribute('aria-label', book.title + ', ' + book.author + ', ' + book.year);
  const yaw = exposed ? 3+rand()*4 : .3+rand()*1.6;
  button.style.cssText = 'left:'+x/108*100+'%;bottom:'+bottom/96*100+'%;width:'+w/108*100+
    '%;height:'+h/96*100+'%;transform:rotate('+angle+'deg);--cloth:'+color+
    ';--depth:'+(h*(book.aspect || .635)/3.24)+'cqw;--delay:'+(id%7)*19+'ms;--turn:-'+yaw+'deg;'+
    '--bend:'+(3+rand()*15)+'%;--shine:'+(rand()*.12+.03)+';--wear:'+(rand()*.23+.06);
  // Express movement in each spine's local coordinates. Viewport changes
  // should resize the pose without starting another transform transition.
  const offset = (dx,dy) => (-100*dx/w)+'%, '+(-100*dy/h)+'%';
  button.style.setProperty('--pulled', offset(1.94,1.78));
  button.style.setProperty('--lifted', offset(2.75,2.72));
  button.innerHTML = '<span class="volume"><span class="side"></span><span class="pages"></span><span class="binding"></span></span>';
  const binding = button.querySelector('.binding');
  binding.append(spine(book,w,h,color));
  if (book.image) {
    button.querySelector('.side').style.backgroundImage='url("'+new URL(book.image, document.baseURI).href+'")';
    if (!book.ink && rand()<.35) binding.style.setProperty('--wrap','url("'+new URL(book.image, document.baseURI).href+'")');
  }
  book.button = button;
  bindBook(button,book);
  bay.append(button);
}

function bindBook(button, book) {
  // Zoom can trigger pointerenter under a stationary cursor.
  button.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || mobile.matches || pinned || e.ctrlKey) return;
    if (book===current && (byAuthor || button.classList.contains('inspecting'))) return;
    show(book);
  });
  button.addEventListener('focus', () => {
    if (button.matches(':focus-visible') && !mobile.matches) { pinned=false; show(book); }
  });
  button.addEventListener('click', () => {
    pinned = !mobile.matches && !(pinned && current===book);
    show(book);
    if (mobile.matches) {
      details.classList.add('open');
      if (button.matches(':focus-visible')) $('.close').focus({preventScroll:true});
    }
  });
}

// Rotation is around the lower left corner. Add the rise of the opposite
// corner and project each neighbour along the same tilt to keep them touching.
function fill(groups,index) {
  const bay=document.createElement('div');
  bay.className='bay';
  shelf.append(bay);
  const rand=randomSource(182*index+71);
  let x=2.65;
  for(const group of groups) {
    const {books,angle=0,align,stack}=group;
    if(stack) {
      let y=2.5;
      const base=align==='end'?105-Math.max(...books.map(b=>b[2])):3;
      for(const tuple of books) {
        place(bay,tuple,base+rand()*3,y+tuple[1],90,false);
        y+=tuple[1]+.28;
      }
      continue;
    }
    const sin=Math.sin(Math.abs(angle)*Math.PI/180);
    const cos=Math.cos(angle*Math.PI/180);
    if(angle<0) x+=sin*books[0][2];
    for(const [n,tuple] of books.entries()) {
      const tilt=angle || (rand()-.5)*.64;
      const rise=Math.max(0,Math.sin(tilt*Math.PI/180)*tuple[1]);
      place(bay,tuple,x,2.35+rise+rand()*.65,tilt,n===books.length-1 && x+tuple[1]<98 && angle<=0);
      x+=(tuple[1]+.42)/cos;
    }
    if(angle>0) x+=sin*books.at(-1)[2] - sin*sin*books.at(-1)[1]/cos - .4;
  }
}

// Static monochrome grain at twice the largest shelf width.
function film() {
  const layer=document.createElement('canvas');
  layer.className='grain';
  layer.setAttribute('aria-hidden','true');
  layer.width=1080; layer.height=1920;
  const ctx=layer.getContext('2d');
  const pixels=ctx.createImageData(layer.width,layer.height);
  const rand=randomSource(5307);
  for(let i=0;i<pixels.data.length;i+=4) {
    const v=128+(rand()+rand()+rand()-1.5)*98;
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v;
    pixels.data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  shelf.append(layer);
}

function show(book, inspect=true) {
  if (book.button.disabled) return;
  current?.button.classList.remove('inspecting','pinned');
  current?.entry?.removeAttribute('aria-current');
  current=book;
  if (byAuthor) book.entry.setAttribute('aria-current','true');
  book.button.classList.toggle('inspecting',inspect && !byAuthor);
  book.button.classList.toggle('pinned',pinned && !byAuthor);
  $('#title').textContent=book.title;
  $('#title').href=book.href;
  $('#author').textContent=book.author;
  $('.jacket').replaceChildren(jacket(book));
  const passage=$('#passage');
  passage.replaceChildren(...(book.quote ? [book.quote.cloneNode(true)] : []));
  passage.hidden=!book.quote;
  passage.scrollTop=0;
  details.scrollTop=0;
  $('#position').textContent=book.year+'  ·  '+(available.indexOf(book)+1)+' / '+available.length;
}

function filter(preferred) {
  const hash=location.hash.slice(1);
  if (byAuthor) window.scrollTo(0,0);
  selected=years.includes(hash) ? hash : '';
  pinned=false;
  details.classList.remove('open');
  available=records.filter(b=>!selected||b.year===selected);
  shelf.setAttribute('aria-label', selected ? 'Books read in '+selected : 'All books');
  for (const b of records) {
    b.button.disabled=!!selected && b.year!==selected;
    b.button.classList.toggle('out', !!selected && !b.button.disabled);
  }
  for (const btn of document.querySelectorAll('nav button')) {
    btn.setAttribute('aria-pressed',btn.value===selected);
  }
  if (byAuthor) available=authorIndex(available);
  const initial = byAuthor ? available.find(b=>b.quote) || available[0]
                           : selected ? available[0] : records[48];
  show(available.includes(preferred) ? preferred : initial,false);
}

function activeButton() {
  return byAuthor ? current.entry : current.button;
}

function step(delta) {
  pinned=false;
  show(available[(available.indexOf(current)+delta+available.length)%available.length]);
  if (byAuthor) current.entry.scrollIntoView({block:'nearest'});
}

function bookSize(book) {
  const random = randomSource(421 + book.id);
  const width = book.pages > 0 ? Math.max(6,Math.min(15,Math.round(5+book.pages/64)))
                               : 7+Math.floor(random()*6);
  const height = book.aspect ? Math.max(76,Math.min(90,Math.round(84*Math.sqrt(.65/book.aspect))))
                             : 79+Math.floor(random()*11);
  return {width,height};
}

// Keep the original arrangement. Pack later readings in ID order so a new
// arrival never changes the location of an earlier one.
function shelveNewBooks() {
  const placed = new Set(bays.flatMap(bay=>bay.flatMap(group=>group.books.map(b=>b[0]))));
  const stacks = bays.flat().filter(group=>group.stack);
  const remaining = group => 89 - group.books.reduce((n,b)=>n+b[1]+.28,0);
  let upright, used = 0;
  for (const book of records) {
    if (placed.has(book.id)) continue;
    const {width,height} = bookSize(book);
    const stack = stacks.sort((a,b)=>remaining(b)-remaining(a))[0];
    if (stack && remaining(stack)>=width+.28) {
      stack.books.push([book.id,width,height]);
      continue;
    }
    if (!upright || used+width+.42>100) {
      if (bays.at(-1).length) bays.push([],[],[]);
      upright = {books:[]};
      bays.find(bay=>!bay.length).push(upright);
      used=0;
    }
    upright.books.push([book.id,width,height]);
    used+=width+.42;
  }
  const rows=bays.length/3;
  shelf.style.gridTemplateRows='repeat('+rows+',1fr)';
  shelf.style.aspectRatio='324 / '+(rows*96);
}
shelveNewBooks();
bays.forEach(fill);
film();
mobile.addEventListener('change', () => {
  details.classList.remove('open');
  pinned=false;
  current.button.classList.remove('pinned');
});
for (const year of ['',...years]) {
  const btn=document.createElement('button');
  btn.textContent=year||'All years';
  btn.value=year;
  btn.onclick=()=>{
    if (year===selected) return;
    const url = new URL(location.href);
    url.searchParams.delete('book');
    url.hash = year;
    history.pushState(null,'',url);
    filter();
  };
  $('nav').append(btn);
}
window.addEventListener('popstate',()=>filter());
// Clicking holds the passage while the pointer crosses other books on its way to the margin.
function releasePin() {
  pinned=false;
  current.button.classList.remove('pinned');
}
shelf.addEventListener('pointerleave',releasePin);
authors.addEventListener('pointerleave',releasePin);
mode.onclick=()=>{
  byAuthor=!byAuthor;
  mode.textContent=byAuthor ? 'Bookshelf' : 'By author';
  shelf.hidden=byAuthor;
  authors.hidden=!byAuthor;
  window.scrollTo(0,0);
  filter(byAuthor ? undefined : current);
};
$('.browse button:first-child').onclick=()=>step(-1);
$('.browse button:last-child').onclick=()=>step(1);
function closeDetails() {
  if (details.classList.contains('open') && details.contains(document.activeElement)) activeButton().focus({preventScroll:true});
  details.classList.remove('open');
  releasePin();
}
$('.close').onclick=closeDetails;
document.addEventListener('keydown', e=>{
  if (e.key==='Escape') closeDetails();
  if (!['ArrowLeft','ArrowRight'].includes(e.key) || e.altKey || e.metaKey) return;
  e.preventDefault();
  step(e.key==='ArrowRight'?1:-1);
  if (shelf.contains(document.activeElement) || authors.contains(document.activeElement)) activeButton().focus({preventScroll:true});
  if (mobile.matches) details.classList.add('open');
});
document.addEventListener('click',e=>{
  if (!details.contains(e.target) && !e.target.closest('.book, #authors button')) closeDetails();
});
const requestedBook = new URLSearchParams(location.search).get('book');
const preferred = records.find(b => String(b.id) === requestedBook || b.previousId === requestedBook);
// Keep links to either copy of a merged book pointing at its corrected year.
if (preferred && (preferred.previousId === requestedBook || (location.hash && location.hash.slice(1) !== preferred.year))) {
  const url = new URL(location.href);
  url.searchParams.set('book',preferred.id);
  url.hash = preferred.year;
  history.replaceState(history.state,'',url);
}
filter(preferred);
if (preferred === current) {
  current.button.classList.add('inspecting');
  current.button.scrollIntoView({block:'nearest'});
}
catalog.hidden=true;
mode.hidden=shelf.hidden=details.hidden=false;
