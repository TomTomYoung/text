'use strict';
const paths = {
  pulse:'M2 12h5l3-8 4 16 3-8h5',
  graph:'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4m-6 4v-4h12v4',
  list:'M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1',
  note:'M5 3h14a2 2 0 0 1 2 2v10l-6 6H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2M15 21v-6h6M7 8h9M7 12h5',
  book:'M4 18V5a2 2 0 0 1 2-2h13v18H6a2 2 0 0 1 0-4h13M9 3v8l2-2 2 2V3',
  folder:'M3 6a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  chapter:'M5 4h14v17l-7-4-7 4z',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0zM16 16l5 5',
  panel:'M3 4h18v16H3zM9 4v16',close:'M6 6l12 12M18 6L6 18',
  check:'M4 12l5 5 11-11', double:'M2 12l5 5 10-11m-6 9 2 2L23 6',
  circle:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0zM8 12l3 3 5-6',
  down:'M6 9l6 6 6-6', right:'M9 6l6 6-6 6', left:'M15 6l-6 6 6 6',
  plus:'M12 5v14M5 12h14', minus:'M5 12h14',more:'M5 12h.1M12 12h.1M19 12h.1',
  play:'M6 4l14 8-14 8z', undo:'M9 5L3 11l6 6M3 11h11a6 6 0 0 1 6 6v2', redo:'M15 5l6 6-6 6M21 11H10a6 6 0 0 0-6 6v2',
  chat:'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9L4 21v-3a2 2 0 0 1-1-2V6a2 2 0 0 1 2-2zM7 9h10M7 13h6',
  action:'M14 2L4 14h7l-1 8 10-12h-7z',
  branch:'M12 21v-4c0-6-7-4-7-10V3m-3 3 3-3 3 3M12 17c0-6 7-4 7-10V3m-3 3 3-3 3 3',
  diamond:'M12 2l10 10-10 10L2 12zM10 9a2 2 0 1 1 3 2l-1 1v1m0 3h.1',
  dice:'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2M8 8h.2M12 12h.2M16 16h.2',
  flag:'M5 22V4c5-5 9 5 15 0v10c-6 5-10-5-15 0',
  target:'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5M9 9h6v6H9z',
  layout:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  edit:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4',
  map:'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0zM14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  user:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2',
  sliders:'M3 7h4m5 0h9M3 17h10m5 0h3M7 5h5v4H7zM13 15h5v4h-5z',
  arrow:'M4 12h15m-6-6 6 6-6 6',return:'M20 5v7a2 2 0 0 1-2 2H4m5-5-5 5 5 5',
  download:'M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5',upload:'M4 15v5h16v-5M12 15V3m-5 5 5-5 5 5',
  copy:'M9 9h12v12H9zM15 5V3H3v12h2', trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0zM9 9a3 3 0 1 1 5 2l-2 2v1m0 3h.1',
  alert:'M12 3l10 18H2zM12 10v4m0 3h.1',restart:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  link:'M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2M14 11a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2',
  file:'M6 3h8l5 5v13H5V3zM14 3v6h5M9 13h6M9 17h6',
  move:'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3m14-6 3 3-3 3'
};
function icon(key,size=17) {
  return '<svg class="icon" aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+
    (key==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="'+
    (key==='more'?3.8:1.8)+'"><path d="'+paths[key]+'"/></svg>';
}
