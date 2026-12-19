import {listeningNotes, recordNotes, creditHeading} from './record-notes.js';

const button = document.getElementById('notesButton');
const panel = document.getElementById('recordNotes');
let generation = 0;

function add(tag,text) {
  const el = document.createElement(tag);
  el.textContent = text;
  panel.append(el);
  return el;
}
function close() {
  generation++;
  panel.hidden = true;
  panel.replaceChildren();
  button.textContent = 'Open sleeve';
  button.setAttribute('aria-expanded','false');
}
document.addEventListener('keydown',e=>{
  if(e.key === 'Escape' && !panel.hidden && !document.querySelector('dialog[open]')){
    close();
    button.focus();
  }
});

export function bindRecord(album,tracks) {
  close();
  button.hidden = !album;
  let dismissed = false;
  button.onclick = async ()=>{
    if (!panel.hidden) return close();
    const version = ++generation;
    panel.hidden = false;
    button.textContent = 'Close sleeve';
    button.setAttribute('aria-expanded','true');
    add('strong',album.title + ' · ' + album.artist);
    for (const line of listeningNotes(tracks)) add('p',line);
    if (dismissed) {
      add('button','Show suggested credits').onclick=()=>{dismissed=false;close();button.click()};
      return;
    }
    const status = add('p','Checking credits…');
    try {
      const rows = await recordNotes(album, async path=>{
        const res = await fetch(path,{signal:AbortSignal.timeout(10000)});
        if (!res.ok) throw Error();
        return res.json();
      });
      if (version !== generation) return;
      status.textContent = rows.length ? 'Suggested album credits · Edition unconfirmed' : 'No verified credits yet.';
      for (const row of rows) {
        add('p',creditHeading(row.label));
        add('strong',row.value);
        for (const source of row.links) {
          const link = add('a',source.title + ' ↗');
          link.href = source.url;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
        }
      }
      if (rows.length) add('button','Wrong match? Hide credits').onclick=()=>{dismissed=true;close();button.click();button.focus()};
    } catch { if(version === generation) status.textContent='Credits unavailable right now.'; }
  };
}
