// Add only mastered, site-hosted releases. No homepage entry or media requests until then.
// Each tape owns its drive scene. Peaks describe the whole track in equal intervals.
const releases = [
  {
    title: 'Με το Πάσο μου',
    src: './assets/music/me-to-paso-mou.mp3',
    cover: './assets/music/me-to-paso-mou.jpg',
    scene: 'riviera',
    seconds: 222,
    peaks: [
      54,68,72,71,66,75,70,74,59,75,72,72,68,71,40,76,66,73,66,70,
      65,75,74,68,75,76,58,64,67,71,76,81,71,74,71,66,71,74,78,73,
      58,40,41,73,75,75,76,78,71,76,76,65,80,81,75,71,76,74,65,81,
      76,66,71,78,78,71,76,68,75,74,88,63,63,62,46,63,61,63,62,81,
      81,78,82,80,80,79,83,85,81,59,85,80,76,74,86,88,88,55,100,73
    ]
  },
  {
    title: 'Στα Έξι Σ’ Αγαπάω',
    src: './assets/music/sta-exi-s-agapao.mp3',
    cover: './assets/music/sta-exi-s-agapao.jpg',
    scene: 'athens',
    seconds: 278,
    peaks: [
      42,49,48,46,50,55,54,51,52,54,58,53,51,51,54,51,51,53,56,56,
      54,53,63,56,56,57,56,57,59,59,60,57,57,61,60,61,61,58,55,56,
      58,62,61,63,62,62,58,63,63,64,66,68,72,69,70,65,71,66,56,63,
      69,71,74,75,73,68,45,43,57,58,64,65,58,59,64,66,63,75,77,78,
      82,85,84,89,85,86,86,86,84,95,99,94,98,97,94,98,100,96,33,10
    ]
  },
  {
    title: 'Δυο και κάτι',
    src: './assets/music/dyo-kai-kati.mp3',
    cover: './assets/music/dyo-kai-kati.jpg',
    scene: 'rio',
    seconds: 264,
    peaks: [
      15,29,23,19,24,30,20,40,56,54,53,50,54,64,54,55,53,51,39,54,
      51,49,37,36,31,58,67,59,63,60,53,64,66,64,63,64,63,50,66,66,
      68,70,69,73,73,66,60,65,63,66,24,47,65,66,76,78,80,59,42,41,
      45,74,73,73,86,84,91,82,72,71,71,73,76,74,80,56,77,86,81,76,
      80,79,78,83,82,82,77,88,87,88,83,96,81,79,75,100,80,78,40,9
    ]
  },
  {
    title: 'Μια φορά τη μέρα μπαίνω',
    src: './assets/music/mia-fora-ti-mera-baino.mp3',
    cover: './assets/music/mia-fora-ti-mera-baino.jpg',
    scene: 'sounion',
    seconds: 186,
    peaks: [
      33,34,41,44,54,54,56,55,54,52,55,48,53,46,55,51,51,55,29,7,
      47,62,59,66,76,50,66,72,64,60,51,60,63,66,67,70,71,70,72,64,
      54,39,36,21,47,29,47,72,79,69,78,61,72,73,71,73,72,81,77,75,
      73,66,78,84,79,69,63,59,48,45,41,54,37,42,63,70,66,76,60,77,
      76,75,82,80,81,84,74,78,78,79,75,73,78,76,73,83,96,96,100,41
    ]
  }
];

const standalone = document.querySelector('main.room');
if (standalone) {
  const { mount } = await import('./room-player.js?v=7d814619697c');
  mount(standalone, releases);
} else if (releases.length) {
  let room, loading;
  const dialog = document.createElement('dialog');
  dialog.className = 'room-dialog';
  dialog.setAttribute('aria-label', 'Vibe Room');

  async function prepare() {
    // Keep the dialog template and its player on the same cached release.
    const template='./vibe.html'+new URL(import.meta.url).search;
    const [response, { mount }] = await Promise.all([fetch(template), import('./room-player.js?v=7d814619697c')]);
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
