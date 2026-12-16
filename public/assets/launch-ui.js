async function loadLaunchPhotos() {
  try {
    const response = await fetch('/api/launch-photos', { cache: 'no-store' });
    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data.photos) && data.photos.length) return data.photos;
    }
  } catch { /* The static manifest is the fallback. */ }
  const response = await fetch('/launch/manifest.json', { cache: 'no-store' });
  if (!response.ok) return [];
  const data = await response.json();
  return Array.isArray(data.photos) ? data.photos : [];
}

export function createLaunchUI(React) {
  const h = React.createElement;

  function useLaunchPhotos() {
    const [photos, setPhotos] = React.useState(null);
    React.useEffect(() => {
      let active = true;
      loadLaunchPhotos().then(list => { if (active) setPhotos(list); }).catch(() => { if (active) setPhotos([]); });
      return () => { active = false; };
    }, []);
    return photos;
  }

  function Gallery() {
    const photos = useLaunchPhotos();
    const gallery = (photos || []).filter(photo => photo.gallery !== false);
    const [index, setIndex] = React.useState(0);
    const [open, setOpen] = React.useState(false);
    const [showAll, setShowAll] = React.useState(false);
    const nextRef = React.useRef(null);
    const count = gallery.length;
    const previewCount = 6;
    React.useEffect(() => {
      const main = document.querySelector('main');
      if (!open || !main) return undefined;
      const previous = main.style.zIndex;
      main.style.zIndex = '40';
      return () => { main.style.zIndex = previous; };
    }, [open]);
    React.useEffect(() => {
      if (!open) return undefined;
      const onKey = (event) => {
        if (event.key === 'Escape') setOpen(false);
        if (event.key === 'ArrowRight') setIndex(current => (current + 1) % count);
        if (event.key === 'ArrowLeft') setIndex(current => (current - 1 + count) % count);
      };
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', onKey);
      nextRef.current?.focus();
      return () => {
        document.body.style.overflow = previousOverflow;
        window.removeEventListener('keydown', onKey);
      };
    }, [open, count]);
    if (!count) return null;
    const photo = gallery[index % count];
    const step = (delta) => setIndex(current => (current + delta + count) % count);
    const visible = showAll ? gallery : gallery.slice(0, previewCount);
    return h('section', { id: 'launch', className: 'launch-gallery', 'aria-labelledby': 'launch-title' },
      h('div', { className: 'edition-intro' },
        h('p', { className: 'eyebrow' }, 'Book launch'),
        h('h2', { id: 'launch-title', className: 'display' }, 'Photographs from the evening.'),
        h('p', { className: 'edition-lead' }, 'The reveal, the group, and the author. Next walks through every photograph in that order.')),
      h('div', { className: 'launch-stage' },
        h('button', { type: 'button', className: 'launch-stage-photo', onClick: () => setOpen(true), 'aria-label': `Open ${photo.alt} full screen` },
          h('img', { src: photo.src, alt: photo.alt, decoding: 'async' })),
        h('button', { type: 'button', className: 'launch-next', onClick: () => step(1) },
          h('span', null, 'Next'),
          h('span', { 'aria-hidden': true }, '→')),
        h('div', { className: 'launch-stage-meta' },
          h('p', null, photo.caption),
          h('p', null, `${(index % count) + 1} / ${count}`))),
      h('ul', { className: 'launch-grid' }, visible.map((item) => {
        const itemIndex = gallery.indexOf(item);
        const selected = itemIndex === index % count;
        return h('li', { key: item.id },
          h('button', {
            type: 'button',
            className: 'launch-tile',
            'aria-label': item.alt,
            'aria-current': selected ? 'true' : undefined,
            onClick: () => { setIndex(itemIndex); setOpen(true); }
          },
            h('img', { src: item.src, alt: '', loading: 'lazy', decoding: 'async' }),
            h('span', null, item.caption)));
      })),
      count > previewCount ? h('button', {
        type: 'button',
        className: 'launch-view-all',
        'aria-expanded': showAll ? 'true' : 'false',
        onClick: () => setShowAll(value => !value)
      }, showAll ? 'Show fewer' : `View all ${count} photographs`) : null,
      open ? h('div', { className: 'launch-screen', role: 'dialog', 'aria-modal': 'true', 'aria-label': photo.alt },
        h('div', { className: 'launch-screen-top' },
          h('p', null, `${(index % count) + 1} / ${count}`),
          h('button', { type: 'button', className: 'launch-screen-close', onClick: () => setOpen(false), 'aria-label': 'Close full screen' }, '×')),
        h('button', { type: 'button', className: 'launch-screen-side launch-screen-prev', onClick: () => step(-1), 'aria-label': 'Previous photograph' }, '←'),
        h('img', { src: photo.src, alt: photo.alt }),
        h('button', { ref: nextRef, type: 'button', className: 'launch-screen-side launch-screen-next', onClick: () => step(1) },
          h('span', { className: 'launch-screen-next-label' }, 'Next'),
          h('span', { 'aria-hidden': true }, '→')),
        h('p', { className: 'launch-screen-caption' }, photo.caption)) : null);
  }

  return { LaunchBanner: Gallery, LaunchGallery() { return null; } };
}
