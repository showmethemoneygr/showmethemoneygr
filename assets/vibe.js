// Add only mastered, site-hosted releases. No homepage entry or media requests until then.
// Each track has {title, genre, src, cover, seconds, peaks}. Peaks are optional.
const releases = [
  {
    title: 'Με το Πάσο μου',
    src: './assets/music/me-to-paso-mou.mp3',
    cover: './assets/music/me-to-paso-mou.jpg',
    seconds: 222,
    peaks: [
      54,68,72,71,66,75,70,74,59,75,72,72,68,71,40,76,66,73,66,70,
      65,75,74,68,75,76,58,64,67,71,76,81,71,74,71,66,71,74,78,73,
      58,40,41,73,75,75,76,78,71,76,76,65,80,81,75,71,76,74,65,81,
      76,66,71,78,78,71,76,68,75,74,88,63,63,62,46,63,61,63,62,81,
      81,78,82,80,80,79,83,85,81,59,85,80,76,74,86,88,88,55,100,73
    ]
  }
];

const standalone = document.querySelector('main.room');
if (standalone) {
  const { mount } = await import('./room-player.js?v=c1f30cd90a13');
  mount(standalone, releases);
} else if (releases.length) {
  let room, loading;
  const dialog = document.createElement('dialog');
  dialog.className = 'room-dialog';
  dialog.setAttribute('aria-label', 'Vibe Room');

  async function prepare() {
    const [response, { mount }] = await Promise.all([fetch('./vibe.html'), import('./room-player.js?v=c1f30cd90a13')]);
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
