(() => {
'use strict';
const copy = {
  "nav_blog": ["Blogg", "Blog"],
  "journal_jump": ["Läs mer på bloggen", "Read the blog"],
  "journal_eyebrow": ["Peter och Viviannes blogg", "Peter & Vivianne’s blog"],
  "journal_title": ["Hänt på Glimminge", "News from Glimminge"],
  "feature_title": ["Från B&B till<br>Glimminge Hideaway", "From B&B to<br>Glimminge Hideaway"],
  "read_post": ["Läs inlägget", "Read in Swedish"],
  "older_posts": ["Visa äldre inlägg", "Show older posts"],
  "hide_posts": ["Dölj äldre inlägg", "Hide older posts"],

  "nav_about": [
    "Gården",
    "The farm"
  ],
  "nav_rooms": [
    "Våra rum",
    "Rooms"
  ],
  "nav_area": [
    "Österlen",
    "Österlen"
  ],
  "nav_contact": [
    "Kontakt",
    "Contact"
  ],
  "nav_location": [
    "Hitta hit",
    "Directions"
  ],
  "prices": [
    "Se priser",
    "View rates"
  ],
  "menu": [
    "Meny",
    "Menu"
  ],
  "hero_title": [
    "Glimminge Hideaway",
    "Glimminge Hideaway"
  ],
  "hero_caption": [
    "Fyra rum på en skånegård på Österlen.<br>En cykeltur från havet.",
    "Four rooms on a farm in Österlen.<br>A bike ride from the sea."
  ],
  "gallery": [
    "Visa bilder",
    "View photos"
  ],
  "intro_eyebrow": [
    "Den 30 maj 2027",
    "From 30 May 2027"
  ],
  "intro_heading": [
    "Från B&B till Hideaway",
    "From B&B to Hideaway"
  ],
  "intro_copy": [
    "Vi heter Peter och Vivianne och har tagit emot gäster på Glimminge sedan 2020. Nu byter vi ut frukostbuffén mot ett kök där ni själva lagar mat. Ta gärna med morgonkaffet ut på er egen uteplats.",
    "We’re Peter and Vivianne. We’ve welcomed guests to Glimminge since 2020. We’re replacing the breakfast buffet with a shared kitchen. Make breakfast in your own time and take your morning coffee out to your private patio."
  ],
  "story_1": [
    "Hemma på gården",
    "At the farm"
  ],
  "story_2": [
    "Frukost när ni vaknar",
    "Breakfast when you wake"
  ],
  "story_3": [
    "En egen uteplats",
    "Your private patio"
  ],
  "book_btn": [
    "Planera vistelsen",
    "Plan your stay"
  ],
  "bullet_1": [
    "Fyra rum i markplan med eget badrum",
    "Four ground-floor rooms with private bathrooms"
  ],
  "bullet_2": [
    "Tillgång till kök och grill",
    "A shared kitchen and barbecue"
  ],
  "bullet_3": [
    "En egen uteplats utanför dörren",
    "A private patio outside your door"
  ],
  "bullet_4": [
    "Två cyklar per rum under cykelsäsongen",
    "Two bikes per room in cycling season"
  ],
  "bullet_5": [
    "Lakan, handdukar och morgonrockar",
    "Bed linen, towels and bathrobes"
  ],
  "bullet_6": [
    "Slutstädning ingår",
    "End-of-stay cleaning included"
  ],
  "choose_room": [
    "Jämför rum",
    "Compare rooms"
  ],
  "booking_fine": [
    "Samma pris i alla fyra rum. Våra gäster är 16 år eller äldre.",
    "All four rooms have the same rates. Guests must be 16 or older."
  ],
  "kitchen_caption": [
    "Ta med en bok till sällskapsrummet<br>när regnet kommer in från havet.",
    "Bring a book to the lounge<br>when the rain rolls in from the sea."
  ],
  "amenities_heading": [
    "På två hjul genom Österlen",
    "Exploring Österlen by bike"
  ],
  "amenity_1": [
    "Morgondopp i Skillinge",
    "A morning swim in Skillinge"
  ],
  "amenity_2": [
    "Medeltidsborgen Glimmingehus",
    "Glimmingehus Castle"
  ],
  "amenity_3": [
    "Småvägarna mellan fälten",
    "Country lanes between the fields"
  ],
  "rooms_heading": [
    "Våra fyra rum",
    "Our four rooms"
  ],
  "show_room": [
    "Förstora bild",
    "Enlarge photo"
  ],
  "come_heading": [
    "Två kilometer till Skillinge",
    "Two kilometres to Skillinge"
  ],
  "come_left": [
    "Följ vägen mellan åkrarna ner till fiskeläget. På cykel tar det ungefär en kvart. Packa badkläder om ni vill ta ett dopp från badstegen i hamnen.",
    "Follow the lane through the fields to the fishing village. It’s about 15 minutes by bike. Bring a swimsuit if you fancy a dip off the harbour steps."
  ],
  "come_right": [
    "Ta med något gott från en gårdsbutik på vägen hem. På gården finns både grill och ett fullt utrustat kök.",
    "Pick up something fresh from a farm shop on your way back. There’s a barbecue and a fully equipped kitchen at the farm."
  ],
  "details_heading": [
    "Inför er vistelse",
    "Before your stay"
  ],
  "label_contact": [
    "Peter & Vivianne",
    "Peter & Vivianne"
  ],
  "label_getting_here": [
    "Hitta hit",
    "Getting here"
  ],
  "text_getting_here": [
    "Från Skillinge är det två kilometer till gården. Håll utkik efter den vita längan med röda fönster.",
    "The farm is two kilometres from Skillinge. Look for the white farmhouse with red windows."
  ],
  "map": [
    "Öppna i Google Maps",
    "Open in Google Maps"
  ],
  "label_book_via": [
    "Priser 2027 för två personer",
    "2027 rates for two guests"
  ],
  "label_stay": [
    "På gården",
    "At the farm"
  ],
  "stay_1": [
    "Vi välkomnar gäster från 16 år.",
    "Guests aged 16 and up are welcome."
  ],
  "stay_2": [
    "Hund kan förbokas i Stranden mot tillägg.",
    "Dogs are welcome in Stranden by prior arrangement for an additional fee."
  ],
  "stay_3": [
    "Wi-fi finns i alla rum.",
    "Wi-Fi is available in all rooms."
  ],
  "label_nearby": [
    "Från gården till Skillinge",
    "From the farm to Skillinge"
  ],
  "near_1": [
    "Ungefär 30 minuter till fots",
    "About 30 minutes on foot"
  ],
  "near_2": [
    "Ungefär 15 minuter med cykel",
    "About 15 minutes by bike"
  ],
  "near_3": [
    "Ungefär 5 minuter med bil",
    "About 5 minutes by car"
  ],
  "label_good": [
    "Mat och frukost",
    "Meals and breakfast"
  ],
  "text_good": [
    "Från den 30 maj 2027 ordnar ni själva frukost och övriga måltider. Köket delar ni med de andra gästerna.",
    "From 30 May 2027, stays are self-catering. The kitchen is shared with the other guests."
  ],
  "closing_caption": [
    "Vi ses på Österlen.<br>Peter & Vivianne",
    "See you in Österlen.<br>Peter & Vivianne"
  ],
  "summer": [
    "Sommarvecka",
    "Summer week"
  ],
  "autumn": [
    "Långhelg",
    "Long weekend"
  ],
  "summer_dates": [
    "30 maj–11 september · söndag till söndag",
    "30 May–11 September · Sunday to Sunday"
  ],
  "autumn_dates": [
    "16 september–19 december · torsdag till söndag",
    "16 September–19 December · Thursday to Sunday"
  ],
  "summer_price": [
    "13 000 kr för sju nätter",
    "SEK 13,000 for seven nights"
  ],
  "autumn_price": [
    "5 500 kr för tre nätter",
    "SEK 5,500 for three nights"
  ],
  "spring": [
    "Besök före 30 maj",
    "Visiting before 30 May"
  ],
  "spring_desc": [
    "7 april–30 maj är Glimminge fortfarande ett B&B. Ett rum för två kostar 1 995 kr per natt inklusive frukost.",
    "From 7 April until 30 May we are still a B&B. A room for two is SEK 1,995 per night, including breakfast."
  ],
  "demo": [
    "Prototyp av Aurora Media",
    "Prototype by Aurora Media"
  ],
  "demo_info": [
    "Prototyp. Datumen är exempel. Ingen tillgänglighet kontrolleras och ingen bokning görs.",
    "Preview only. Dates illustrate the stay options. No live availability is shown and no booking is made."
  ],
  "season": [
    "Vistelse",
    "Stay"
  ],
  "arrival": [
    "Datum",
    "Dates"
  ],
  "room": [
    "Rum",
    "Room"
  ],
  "check": [
    "Visa sammanfattning",
    "Review stay"
  ],
  "review": [
    "Er vistelse",
    "Your stay"
  ],
  "change": [
    "Ändra val",
    "Edit choices"
  ],
  "close": [
    "Stäng",
    "Close"
  ],
  "done": [
    "Klar",
    "Done"
  ],
  "subtotal": [
    "Pris för två",
    "Price for two"
  ],
  "included": [
    "Lakan, handdukar och slutstädning ingår. Självhushåll för två gäster från 16 år.",
    "Includes linen, towels and end-of-stay cleaning. Self-catering for two guests aged 16 or over."
  ],
  "noBooking": [
    "Inget har skickats eller bokats. Det här är en förhandsvisning.",
    "No request has been sent and no booking has been made. This is a preview."
  ],
  "datePrompt": [
    "Välj vistelsedatum",
    "Select dates"
  ],
  "pictures": [
    "Bilder från Glimminge",
    "Photos of Glimminge"
  ],
  "backtop": [
    "Till toppen",
    "Back to top"
  ]
};
const rooms = [
  {
    "name": "Stranden",
    "id": "stranden",
    "info": [
      [
        "Från gaveln ser ni ut över åkrarna. Vill ni ta med hunden går det bra i det här rummet om ni bokar det i förväg.",
        "Två sängar på 90 cm som kan stå isär",
        "Dusch och wc"
      ],
      [
        "Stranden sits at the end of the house with views across the fields. Dogs are welcome in this room by prior arrangement for an additional fee.",
        "Two 90 cm beds that can be separated",
        "Shower and WC"
      ]
    ]
  },
  {
    "name": "Fågelboet",
    "id": "fagelboet",
    "info": [
      [
        "Ett rum i naturtoner med egen ingång. Ta ett långt bad efter cykelturen och slå er sedan ner i rottingfåtöljerna utanför dörren.",
        "En dubbelsäng på 160 cm",
        "Bubbelbadkar med dusch och wc"
      ],
      [
        "A room in natural tones with a private entrance. Enjoy a long soak after a bike ride, then settle into a wicker chair outside.",
        "A 160 cm double bed",
        "Whirlpool bath with shower and WC"
      ]
    ]
  },
  {
    "name": "Kajutan",
    "id": "kajutan",
    "info": [
      [
        "Träpanelen och de randiga kuddarna påminner om havet. I det rymliga badrummet finns plats för rullstol och anpassade blandare.",
        "Två sängar på 90 cm som kan stå isär",
        "Dusch och wc i ett stort mosaikklätt badrum"
      ],
      [
        "Wood panelling and striped cushions evoke the coast. The spacious bathroom has room for a wheelchair and adapted taps.",
        "Two 90 cm beds that can be separated",
        "Shower and WC in a spacious mosaic bathroom"
      ]
    ]
  },
  {
    "name": "Residenset",
    "id": "residenset",
    "info": [
      [
        "Här bor ni lite för er själva, med egen ingång, vita takbjälkar och blåvita textilier. Precis utanför dörren väntar en egen uteplats.",
        "Dubbelsäng på 180 cm med hel madrass",
        "Dusch och wc"
      ],
      [
        "A quiet room in the west wing, with its own entrance, white ceiling beams and blue and white fabrics. The private patio is just outside.",
        "A 180 cm double bed with one mattress",
        "Shower and WC"
      ]
    ]
  }
];
const pics = [
  [
    "solnedgang",
    "Kvällssol över trädgården",
    "Sunset over the garden"
  ],
  [
    "skanegarden",
    "Den vitkalkade gårdslängan med röda fönster",
    "The whitewashed farmhouse with red windows"
  ],
  [
    "morgonkaffe",
    "Dukat för kaffe vid fönstret",
    "Coffee by the window"
  ],
  [
    "uteplats",
    "Uteplats med vinrankor och utsikt över fälten",
    "A vine-covered terrace overlooking the fields"
  ],
  [
    "stranden",
    "Stranden med rutiga sänggavlar och träbjälkar",
    "Stranden with checked headboards and wooden beams"
  ],
  [
    "fagelboet",
    "Fågelboet med dubbelsäng och två sänglampor",
    "Fågelboet with a double bed and two bedside lamps"
  ],
  [
    "kajutan",
    "Kajutan med träpanel och randiga kuddar i rött och blått",
    "Kajutan with wood panelling and striped cushions"
  ],
  [
    "residenset",
    "Residenset med blåvita textilier",
    "Residenset with blue and white textiles"
  ],
  [
    "sallskapsrum",
    "Fåtöljer vid fönstret i sällskapsrummet",
    "Armchairs by the window in the lounge"
  ],
  [
    "kusten",
    "Stenstrand vid Österlens kust",
    "A rocky beach on the Österlen coast"
  ],
  [
    "glimmingehus",
    "Glimmingehus på andra sidan åkern",
    "Glimmingehus across the fields"
  ],
  [
    "falt",
    "Åkrarna mellan gården och havet",
    "Fields between the farm and the sea"
  ],
  [
    "sommarkvall",
    "Kvällsljus över sädesfältet",
    "Evening light over the grain field"
  ],
  [
    "landsvagen",
    "Landsvägen utanför Glimminge",
    "The road outside Glimminge"
  ],
  [
    "utsikt",
    "Utsikt mot trädgården från rummet Stranden",
    "Garden view from the Stranden room"
  ]
];
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $=q=>document.querySelector(q);
const all=q=>[...document.querySelectorAll(q)];
const on=(selector,event,fn)=>all(selector).forEach(el=>el.addEventListener(event,fn));
let lang=0, room=0, picture=0;
const t=k=>copy[k][lang];
const text=(selector,value)=>{$(selector).textContent=value;};
const nav=$('#siteNav'), menu=$('#menuToggle');
const planner=$('#planner'), gallery=$('#gallery'), form=$('#planOptions');
const dates=$('#dates'), roomSelect=$('#roomSelect');
const tabs=all('.room-thumb-btn');
const getSeason=()=>form.elements.season.value;

function toggleMenu(show){
  menu.setAttribute('aria-expanded',String(show));
  nav.classList.toggle('open',show);
  menu.setAttribute('aria-label',show?t('close'):t('menu'));
  menu.querySelector('path').setAttribute('d',show?'M5 5l14 14m0-14L5 19':'M2 8h20M2 16h20');
}
menu.addEventListener('click',()=>{toggleMenu(!nav.classList.contains('open'));if(nav.classList.contains('open')) nav.querySelector('a').focus({preventScroll:true});});
document.addEventListener('click',e=>{if(!menu.contains(e.target))toggleMenu(false);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){toggleMenu(false);menu.focus();}});
document.addEventListener('focusin',e=>{if(!e.target.closest('.site-header'))toggleMenu(false);});
window.matchMedia('(min-width:961px)').addEventListener('change',()=>toggleMenu(false));

function setRoom(i,focus=false){
  room=(i+rooms.length)%rooms.length;
  tabs.forEach((tab,j)=>{
    tab.setAttribute('aria-selected',String(j===room));
    tab.classList.toggle('is-active',j===room);
    tab.tabIndex=j===room?0:-1;
  });
  const selected=rooms[room];
  $('#roomInfo').setAttribute('aria-labelledby','room'+room);
  text('#roomName',selected.name);
  text('#roomDesc',selected.info[lang][0]);
  text('#roomFact',selected.info[lang].slice(1).join(' · '));
  roomSelect.value=String(room);
  if(focus) tabs[room].focus();
}
tabs.forEach((tab,i)=>tab.addEventListener('click',()=>setRoom(i)));
on('.room-thumbs','keydown',e=>{
  const idx={ArrowRight:room+1,ArrowLeft:room-1,ArrowDown:room+2,ArrowUp:room-2,Home:0,End:rooms.length-1}[e.key];
  if(idx===undefined)return;
  e.preventDefault();setRoom(idx,true);
});
on('[data-dir]','click',e=>setRoom(room+(e.currentTarget.dataset.dir==='next'?1:-1)));

function setPic(i){
  picture=(i+pics.length)%pics.length;
  const pic=pics[picture];
  $('#largePic').src='/demo/glimminge/bilder/'+pic[0]+'.webp';
  $('#largePic').alt=pic[1+lang];
  text('#picLabel',pic[1+lang]);
  text('#picN',(picture+1)+' / '+pics.length);
}
function showPic(i){setPic(i);gallery.showModal();}
on('[data-photo]','click',e=>showPic(Number(e.currentTarget.dataset.photo)));
on('#viewRoom','click',()=>showPic(4+room));
on('#previous','click',()=>setPic(picture-1));
on('#next','click',()=>setPic(picture+1));
gallery.addEventListener('keydown',e=>{
  if(e.key==='ArrowRight')setPic(picture+1);
  if(e.key==='ArrowLeft')setPic(picture-1);
});
let touch;
on('.gallery-inner','touchstart',e=>{touch=e.touches[0];});
on('.gallery-inner','touchend',e=>{
  if(!touch)return;
  const x=e.changedTouches[0].clientX-touch.clientX;
  const y=e.changedTouches[0].clientY-touch.clientY;
  if(Math.abs(x)>50&&Math.abs(x)>Math.abs(y)*1.5)setPic(picture+(x<0?1:-1));
  touch=null;
});
on('[data-close]','click',e=>e.currentTarget.closest('dialog').close());
on('dialog','click',e=>{
  const box=e.currentTarget.getBoundingClientRect();
  if(e.target===e.currentTarget&&(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom))e.currentTarget.close();
});

// Each date is an illustration of the rate period. No availability service is called.
const seasons={
  summer:{first:'2027-05-30',last:'2027-09-11',length:7,price:13000},
  autumn:{first:'2027-09-16',last:'2027-12-19',length:3,price:5500}
};
function choiceDates(){
  const old=dates.value, key=getSeason(), s=seasons[key];
  const format=new Intl.DateTimeFormat(lang?'en-GB':'sv-SE',{day:'numeric',month:'long',timeZone:'UTC'});
  const day=86400000;
  dates.replaceChildren(new Option(t('datePrompt'),''));
  for(let d=Date.parse(s.first);d+(s.length-1)*day<=Date.parse(s.last);d+=day*7){
    const from=new Date(d), to=new Date(d+s.length*day);
    dates.add(new Option(format.formatRange(from,to)+' 2027',from.toISOString().slice(0,10)));
  }
  dates.value=[...dates.options].some(o=>o.value===old)?old:'';
  text('#period',t(key+'_dates'));
}
function showReview(show){
  form.hidden=show; $('#review').hidden=!show;
  text('#planTitle',t(show?'review':'book_btn'));
  planner.scrollTop=0;
  if(planner.open)(show?$('#edit'):form.querySelector('input:checked')).focus({preventScroll:true});
}
on('[data-plan]','click',e=>{
  const season=e.currentTarget.dataset.season;
  if(season)form.elements.season.value=season;
  roomSelect.value=String(room);
  choiceDates();showReview(false);planner.showModal();planner.scrollTop=0;
});
on('[name="season"]','change',choiceDates);
roomSelect.addEventListener('change',()=>setRoom(+roomSelect.value));
form.addEventListener('submit',e=>{
  e.preventDefault();
  if(!dates.value)return;
  const c=seasons[getSeason()];
  text('#chosenName',rooms[room].name);
  $('#chosenPic').src='/demo/glimminge/bilder/'+rooms[room].id+'.webp';
  text('#chosenDates',dates.selectedOptions[0].textContent);
  text('#chosenPrice',lang?'SEK '+c.price.toLocaleString('en-GB'):c.price.toLocaleString('sv-SE')+' kr');
  showReview(true);
});
on('#edit','click',()=>showReview(false));
const labels=[
  ['#menuToggle','Meny','Menu'],['#siteNav','Huvudmeny','Main navigation'],['.lang-switch','Välj språk','Select language'],
  ['.cards-band','Gården i bilder','Farm photos'],['.booking-band','Det här ingår','Included in your stay'],
  ['.scene-kitchen','Sällskapsrummet','Lounge'],['.amenities-band','Upplev Österlen','Explore Österlen'],
  ['#rooms','Rummen på Glimminge','Rooms at Glimminge'],['.room-thumbs','Välj rum att visa','Choose a room'],
  ['[data-dir="prev"]','Föregående rum','Previous room'],['[data-dir="next"]','Nästa rum','Next room'],
  ['.scene-come','Vägen till Skillinge','The road to Skillinge'],['#details','Praktisk information och kontakt','Practical information and contact'],
  ['.scene-closing','Landsvägen vid Glimminge','Country lane by Glimminge'],['.footer-links','Sidfotsmeny','Footer navigation'],
  ['#previous','Föregående bild','Previous image'],['#next','Nästa bild','Next image'],['.dismiss','Stäng','Close']
];
// Article titles and dates are also present in the HTML, even without JavaScript.
function formatPostDates() {
  const format = new Intl.DateTimeFormat(lang ? 'en-GB' : 'sv-SE',
    { dateStyle: 'long', timeZone: 'UTC' });
  all('#blogg time').forEach(el => { el.textContent = format.format(new Date(el.dateTime)); });
}

function postItem(row) {
  const url = new URL(row.link);
  if (url.origin !== 'https://glimminge.se' || url.username || url.password ||
      !/^\/[\w%-]+\/?$/.test(url.pathname)) throw new Error('Unexpected article URL');
  const date = row.date.slice(0, 10);
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date))) throw new Error('Invalid date');
  const heading = row.title.rendered;
  if (typeof heading !== 'string' || !heading.trim()) throw new Error('Empty title');
  const li = document.createElement('li');
  const link = document.createElement('a');
  link.href = url.origin + url.pathname;
  link.rel = 'noopener noreferrer';
  link.target = '_blank';
  const time = document.createElement('time');
  time.dateTime = date;
  const span = document.createElement('span');
  span.lang = 'sv';
  // Decode WordPress entities without treating titles as markup.
  const entities = { amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',ndash:'–',mdash:'—' };
  span.textContent = heading.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (whole,key) => {
    if (key.startsWith('#x')) return String.fromCodePoint(parseInt(key.slice(2),16));
    if (key.startsWith('#')) return String.fromCodePoint(Number(key.slice(1)));
    return Object.hasOwn(entities,key) ? entities[key] : whole;
  });
  link.append(time,span);
  li.append(link);
  return li;
}

async function refreshPosts() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5500);
  try {
    const response = await fetch('https://glimminge.se/wp-json/wp/v2/posts?per_page=30&_fields=id,date,link,title',
      { credentials:'omit', referrerPolicy:'no-referrer', redirect:'error', signal:controller.signal });
    if (!response.ok) return;
    const posts = await response.json();
    if (!Array.isArray(posts) || posts.length < 4 || posts.length > 30) return;
    // The feature about the 2027 change has its own editorial placement.
    const entries = posts.filter(p => p.id !== 1538).map(postItem);
    const previous = all('#blogg .post-list a');
    if (entries.length < previous.length || $('#blogg').contains(document.activeElement)) return;
    if (entries.length === previous.length && entries.every((item,i) => {
      const link = item.firstElementChild;
      return previous[i].href === link.href && previous[i].querySelector('span').textContent === link.querySelector('span').textContent &&
        previous[i].querySelector('time').dateTime === link.querySelector('time').dateTime;
    })) return;
    $('#recentPosts').replaceChildren(...entries.slice(0,3));
    $('#earlierPosts').replaceChildren(...entries.slice(3));
    formatPostDates();
  } catch {
    // Network, CORS or invalid content: keep the complete local list.
  } finally { clearTimeout(timeout); }
}

function setLanguage(l){
  lang=l;
  formatPostDates();
  document.documentElement.lang=l?'en':'sv';
  document.title=l?'Glimminge Hideaway – Österlen, near Skillinge':'Glimminge Hideaway – på Österlen, nära Skillinge';
  all('[data-i18n]').forEach(el=>{el.innerHTML=t(el.dataset.i18n);});
  all('.lang-btn').forEach(el=>{
    const active=el.dataset.lang===document.documentElement.lang;
    el.setAttribute('aria-pressed',String(active));el.classList.toggle('is-active',active);
  });
  all('[data-pic]').forEach(el=>{el.alt=pics[+el.dataset.pic][1+lang];});
  labels.forEach(row=>all(row[0]).forEach(el=>el.setAttribute('aria-label',row[lang+1])));
  setRoom(room);choiceDates();showReview(false);
}
on('[data-lang]','click',e=>setLanguage(e.currentTarget.dataset.lang==='en'?1:0));
setLanguage(0);
refreshPosts();

      /* ==================== MOTION ==================== */
      if (!reducedMotion) {
        try {
          document.documentElement.classList.add('js-anim');

          const heroBg = document.querySelector('.hero-bg');
          const heroTitle = document.querySelector('.hero-title');
          const heroCaption = document.querySelector('.hero-caption');
          const header = document.querySelector('.site-header');
          const storyPhotos = document.querySelectorAll('.story-photo');
          const storyTitles = document.querySelectorAll('.story-title');
          const detailRules = document.querySelectorAll('.detail-rule');

          [heroBg, heroTitle, heroCaption, header].forEach(function (el) {
            if (el) el.classList.add('is-pre');
          });
          storyPhotos.forEach(function (el) { el.classList.add('is-pre'); });
          storyTitles.forEach(function (el) { el.classList.add('is-pre'); });
          detailRules.forEach(function (el) { el.classList.add('is-pre'); });

          requestAnimationFrame(function () {
            if (heroBg) heroBg.classList.remove('is-pre');
            setTimeout(function () {
              if (heroTitle) heroTitle.classList.remove('is-pre');
            }, 300);
            setTimeout(function () {
              if (heroCaption) heroCaption.classList.remove('is-pre');
            }, 450);
            setTimeout(function () {
              if (header) header.classList.remove('is-pre');
            }, 650);
          });

          if ('IntersectionObserver' in window) {
            const cardsSection = document.querySelector('.cards-band');
            if (cardsSection) {
              const cardObs = new IntersectionObserver(function (entries, obs) {
                entries.forEach(function (entry) {
                  if (entry.isIntersecting) {
                    storyPhotos.forEach(function (photo, i) {
                      setTimeout(function () {
                        photo.classList.remove('is-pre');
                        if (storyTitles[i]) {
                          setTimeout(function () {
                            storyTitles[i].classList.remove('is-pre');
                          }, 200);
                        }
                      }, i * 120);
                    });
                    obs.disconnect();
                  }
                });
              }, { threshold: 0.15 });
              cardObs.observe(cardsSection);
            }

            const detailsSection = document.querySelector('.details-band');
            if (detailsSection) {
              const detailsObs = new IntersectionObserver(function (entries, obs) {
                entries.forEach(function (entry) {
                  if (entry.isIntersecting) {
                    const leftRules = detailsSection.querySelectorAll('[data-col="left"] .detail-rule');
                    const rightRules = detailsSection.querySelectorAll('[data-col="right"] .detail-rule');
                    leftRules.forEach(function (r) { r.classList.remove('is-pre'); });
                    setTimeout(function () {
                      rightRules.forEach(function (r) { r.classList.remove('is-pre'); });
                    }, 150);
                    obs.disconnect();
                  }
                });
              }, { threshold: 0.12 });
              detailsObs.observe(detailsSection);
            }
          } else {
            storyPhotos.forEach(function (el) { el.classList.remove('is-pre'); });
            storyTitles.forEach(function (el) { el.classList.remove('is-pre'); });
            detailRules.forEach(function (el) { el.classList.remove('is-pre'); });
          }

          /* Kitchen scene subtle 85% scroll drift */
          const kitchenBand = document.querySelector('.scene-kitchen');
          const kitchenImg = document.getElementById('kitchenParallax');
          if (kitchenBand && kitchenImg) {
            let ticking = false;
            window.addEventListener('scroll', function () {
              if (!ticking) {
                requestAnimationFrame(function () {
                  const rect = kitchenBand.getBoundingClientRect();
                  const vh = window.innerHeight;
                  if (rect.bottom > 0 && rect.top < vh) {
                    const progress = (rect.top + rect.height / 2 - vh / 2) / vh;
                    const offset = Math.max(-rect.height*.085, Math.min(rect.height*.085, progress * -60));
                    kitchenImg.style.transform = 'translate3d(0, ' + offset.toFixed(1) + 'px, 0)';
                  }
                  ticking = false;
                });
                ticking = true;
              }
            }, { passive: true });
          }
        } catch (e) {
          document.documentElement.classList.remove('js-anim');
        }
      }

})();
