// Add only mastered, site-hosted releases. No homepage entry or media requests until then.
// Each track has {title, genre, src, cover, seconds, peaks}. Peaks are optional.
const releases = [];

const standalone = document.querySelector('main.room');
if (standalone) {
  const { mount } = await import('./room-player.js?v=f7c815c87473');
  mount(standalone, releases);
} else if (releases.length) {
  let room, loading;
  const dialog = document.createElement('dialog');
  dialog.className = 'room-dialog';
  dialog.setAttribute('aria-label', 'Vibe Room');

  async function prepare() {
    const [response, { mount }] = await Promise.all([fetch('./vibe.html'), import('./room-player.js?v=f7c815c87473')]);
    if (!response.ok) throw Error('Vibe Room unavailable');
    const page = new DOMParser().parseFromString(await response.text(), 'text/html');
    const css = page.querySelector('#room-style');
    await new Promise((resolve, reject) => {
      css.onload = resolve;
      css.onerror = reject;
      document.head.append(css);
    });
    const surface = page.querySelector('main.room');
    dialog.append(surface);
    document.body.append(dialog);
    room = mount(surface, releases, dialog);
  }

  async function open(event) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    try {
      loading ??= prepare();
      await loading;
      room.syncLanguage();
      dialog.showModal();
    } catch {
      location.assign('./vibe.html');
    }
  }

  for (const toggle of document.querySelectorAll('.menu-toggle')) {
    const button = document.createElement('button');
    button.className = 'music-return';
    button.type = 'button';
    button.setAttribute('aria-label','Vibe Room');
    button.setAttribute('aria-haspopup','dialog');
    button.innerHTML = '<i></i><i></i><i></i>';
    button.addEventListener('click', open);
    toggle.before(button);
  }
  for (const nav of document.querySelectorAll('.navlinks,.foot-links')) {
    const link = document.createElement('a');
    link.href = './vibe.html';
    link.className = 'open-room';
    link.setAttribute('aria-haspopup','dialog');
    link.textContent = nav.matches('.navlinks') ? 'VIBE ROOM' : 'Vibe Room';
    link.addEventListener('click',open);
    nav.querySelector('[href="./tools.html"]').after(link);
  }
}
