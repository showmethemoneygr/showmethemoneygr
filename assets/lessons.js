// These pages have a URL per language. Remember that choice on the shared pages.
try { sessionStorage.setItem('smtm-lang', document.documentElement.lang); } catch {}

const video = document.querySelector('#video');
if (video) {
  const language = document.querySelector('.language');
  const links = Array.from(document.querySelectorAll('.chapters a'));
  const starts = links.map(link => Number(new URL(link.href).searchParams.get('t')));
  let active;
  function highlight() {
    const chapter = links[starts.findLastIndex(time => time <= video.currentTime)];
    if (chapter === active) return;
    active?.removeAttribute('aria-current');
    chapter?.setAttribute('aria-current', 'time');
    language.search = chapter?.search || '';
    active = chapter;
  }
  function openChapter() {
    const requested = new URLSearchParams(location.search).get('t');
    const time = Number(requested);
    if (requested === null && !video.readyState) return;
    if (starts.includes(time)) {
      language.search = time ? `?t=${time}` : '';
      video.preload = 'metadata';
      video.currentTime = time;
    }
  }
  links.forEach((link, index) => link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (link.href !== location.href) history.pushState(null, '', link.href);
    video.currentTime = starts[index];
    video.play().catch(() => { /* The native play button is still available. */ });
    if (video.getBoundingClientRect().top < 0) video.scrollIntoView({block:'center'});
  }));
  video.addEventListener('timeupdate', highlight);
  const status = video.nextElementSibling;
  video.addEventListener('error', () => { status.hidden = false; });
  video.addEventListener('playing', () => { status.hidden = true; });
  if (video.error) status.hidden = false;
  window.addEventListener('popstate', openChapter);
  openChapter();
}
