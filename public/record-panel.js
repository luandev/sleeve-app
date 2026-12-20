import {listeningNotes, recordNotes, creditHeading} from './record-notes.js';
import {
  STORAGE_KEY,
  createEditionCorrection,
  libraryFromAlbum
} from './edition-correction.js';
import {createStatusSession} from './card-status.js';

const button = document.getElementById('notesButton');
const panel = document.getElementById('recordNotes');
let generation = 0;
let statusSession = null;
let statusTimer = null;
let statusPoll = null;

function add(tag,text) {
  const el = document.createElement(tag);
  el.textContent = text;
  panel.append(el);
  return el;
}
function stopStatus() {
  if (statusSession) statusSession.dispose();
  statusSession = null;
  statusPoll = null;
  if (statusTimer) clearTimeout(statusTimer);
  statusTimer = null;
}
document.addEventListener('visibilitychange', () => {
  if (!statusSession || !statusPoll) return;
  if (document.hidden) {
    statusSession.setVisible(false);
    if (statusTimer) clearTimeout(statusTimer);
    statusTimer = null;
  } else {
    statusSession.setVisible(true);
    void statusPoll();
  }
});
function close() {
  generation++;
  stopStatus();
  panel.hidden = true;
  panel.replaceChildren();
  button.textContent = 'Open sleeve';
  button.setAttribute('aria-expanded','false');
}
function readOverlay() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
  } catch {
    return null;
  }
}
function writeOverlay(snapshot) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
}
function overlayFor(album, tracks) {
  const saved = readOverlay();
  const overlay = createEditionCorrection({saved, save: writeOverlay});
  if (!saved?.albums?.[album.id]) {
    overlay.bind({
      library: libraryFromAlbum(album, tracks),
      candidates: [],
      queue: (tracks || []).map(track => track.id)
    });
  }
  return overlay;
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
  const overlay = album ? overlayFor(album, tracks) : null;
  button.onclick = async ()=>{
    if (!panel.hidden) return close();
    const version = ++generation;
    panel.hidden = false;
    button.textContent = 'Close sleeve';
    button.setAttribute('aria-expanded','true');
    add('strong',album.title + ' · ' + album.artist);
    for (const line of listeningNotes(tracks)) add('p',line);
    const view = overlay.current(album.id);
    add('p', view.attribution);
    add('p', 'Library copy · ' + view.plex.title + ' · ' + view.plex.artist + (view.plex.year ? ' · ' + view.plex.year : ''));
    const inspect = add('button', view.inspecting ? 'Close edition inspect' : 'Inspect editions');
    const reopenAndReturn = () => {
      const reopen = button.onclick;
      close();
      button.onclick = reopen;
      void Promise.resolve(reopen()).then(() => {
        const next = [...panel.querySelectorAll('button')].find(el => /Inspect editions|Close edition inspect/.test(el.textContent || ''));
        next?.focus();
      });
    };
    inspect.onclick = () => {
      if (view.inspecting) overlay.close(album.id);
      else overlay.inspect(album.id);
      reopenAndReturn();
    };
    if (view.inspecting && view.pressings.length === 0) {
      add('p', 'Two pressings are not available. Edition remains unconfirmed.');
    }
    if (view.inspecting) {
      for (const pressing of view.pressings) {
        add('button', 'Choose ' + pressing.label).onclick = () => {
          overlay.choose(album.id, pressing.releaseId);
          reopenAndReturn();
        };
      }
    }
    if (view.correctionActive) {
      add('button', 'Reset edition').onclick = () => {
        overlay.reset(album.id);
        reopenAndReturn();
      };
    }
    add('p', 'Keyboard return · Inspect editions');
    const cardStatus = add('p', 'Checking card status…');
    cardStatus.setAttribute('aria-live', 'polite');
    stopStatus();
    const session = createStatusSession();
    statusSession = session;
    session.select(album.id);
    let statusEtag = null;
    const pollStatus = async () => {
      if (version !== generation) return;
      if (document.hidden) {
        session.setVisible(false);
        return;
      }
      session.setVisible(true);
      try {
        const headers = statusEtag ? {'If-None-Match': statusEtag} : {};
        const res = await fetch('/api/card-status?album=' + encodeURIComponent(album.id), {
          headers,
          signal: AbortSignal.timeout(10000)
        });
        if (version !== generation) return;
        if (res.status === 304) session.acceptNotModified();
        else if (!res.ok) throw Error();
        else {
          statusEtag = res.headers.get('ETag') || statusEtag;
          const body = await res.json();
          const accepted = session.accept({...body, generation: session.generation()});
          if (accepted.accepted && accepted.announce && accepted.spoken) cardStatus.textContent = accepted.spoken;
        }
        const delay = session.nextPollMs();
        if (delay != null) statusTimer = setTimeout(() => void pollStatus(), delay);
      } catch {
        if (version === generation) cardStatus.textContent = 'Card status unavailable';
      }
    };
    statusPoll = pollStatus;
    void pollStatus();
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
