let photos = [];
let replaceId = null;
let request = null;

const list = () => document.querySelector('#launch-list');
const message = () => document.querySelector('#launch-message');
const fileInput = () => document.querySelector('#launch-file');

function setMessage(text) {
  const node = message();
  if (node) node.textContent = text;
}

function resizeImage(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve({ image: canvas.toDataURL('image/jpeg', 0.82), width: canvas.width, height: canvas.height });
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read that image'));
    };
    image.src = url;
  });
}

function render() {
  const root = list();
  if (!root) return;
  root.replaceChildren();
  if (!photos.length) {
    const empty = document.createElement('p');
    empty.className = 'admin-panel-copy';
    empty.textContent = 'No launch photographs yet. Add one to show it on the book site.';
    root.append(empty);
    return;
  }
  photos.forEach((photo, index) => {
    const card = document.createElement('article');
    card.className = 'launch-admin-card';
    const preview = document.createElement('img');
    preview.src = photo.src;
    preview.alt = '';
    const fields = document.createElement('div');
    fields.className = 'launch-admin-fields';

    const captionLabel = document.createElement('label');
    captionLabel.textContent = 'Caption';
    const caption = document.createElement('input');
    caption.value = photo.caption || '';
    caption.maxLength = 140;
    caption.addEventListener('input', () => { photo.caption = caption.value; });
    captionLabel.append(caption);

    const altLabel = document.createElement('label');
    altLabel.textContent = 'Description';
    const alt = document.createElement('input');
    alt.value = photo.alt || '';
    alt.maxLength = 180;
    alt.required = true;
    alt.addEventListener('input', () => { photo.alt = alt.value; });
    altLabel.append(alt);

    const toggles = document.createElement('div');
    toggles.className = 'launch-admin-toggles';
    for (const [key, label] of [['banner', 'Show in banner'], ['gallery', 'Show in gallery']]) {
      const toggle = document.createElement('label');
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = Boolean(photo[key]);
      box.addEventListener('change', () => { photo[key] = box.checked; });
      toggle.append(box, document.createTextNode(label));
      toggles.append(toggle);
    }

    const actions = document.createElement('div');
    actions.className = 'launch-admin-actions';
    const moveUp = button('Up', () => move(index, -1));
    const moveDown = button('Down', () => move(index, 1));
    moveUp.disabled = index === 0;
    moveDown.disabled = index === photos.length - 1;
    const replace = button('Replace image', () => {
      replaceId = photo.id;
      fileInput().click();
    });
    const remove = button('Remove', () => {
      photos = photos.filter(item => item.id !== photo.id);
      render();
    });
    actions.append(moveUp, moveDown, replace, remove);
    fields.append(captionLabel, altLabel, toggles, actions);
    card.append(preview, fields);
    root.append(card);
  });
}

function button(label, onClick) {
  const node = document.createElement('button');
  node.type = 'button';
  node.className = 'admin-secondary';
  node.textContent = label;
  node.addEventListener('click', onClick);
  return node;
}

function move(index, delta) {
  const next = index + delta;
  if (next < 0 || next >= photos.length) return;
  const [photo] = photos.splice(index, 1);
  photos.splice(next, 0, photo);
  render();
}

async function savePhotos() {
  for (const photo of photos) {
    photo.alt = photo.alt.trim();
    photo.caption = photo.caption.trim() || photo.alt;
    if (!photo.alt) throw new Error('Add a description for every photograph');
  }
  const result = await request('/api/admin/launch-photos', { method: 'PUT', body: JSON.stringify({ photos }) });
  photos = result.photos;
  render();
}

async function upload(file) {
  const resized = await resizeImage(file);
  const current = replaceId ? photos.find(photo => photo.id === replaceId) : null;
  await savePhotos();
  const result = await request('/api/admin/launch-photos', {
    method: 'POST',
    body: JSON.stringify({
      id: current?.id,
      alt: current?.alt || 'Book launch photograph',
      caption: current?.caption || 'Book launch photograph',
      banner: current ? current.banner : false,
      gallery: current ? current.gallery : true,
      position: current?.position || 'center',
      ...resized
    })
  });
  photos = result.photos;
  replaceId = null;
  render();
}

export function mountLaunchAdmin(apiRequest) {
  request = apiRequest;
  const add = document.querySelector('#launch-add');
  const save = document.querySelector('#launch-save');
  const input = fileInput();
  if (!add || !save || !input || add.dataset.ready) return;
  add.dataset.ready = 'true';
  add.addEventListener('click', () => {
    replaceId = null;
    input.click();
  });
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setMessage('Preparing the photograph…');
    try {
      await upload(file);
      setMessage('Photograph updated.');
    } catch (error) {
      setMessage(error.message);
    }
  });
  save.addEventListener('click', async () => {
    save.disabled = true;
    setMessage('Saving photographs…');
    try {
      await savePhotos();
      setMessage('Launch photographs saved. Refresh the book site to see them.');
    } catch (error) {
      setMessage(error.message);
    } finally {
      save.disabled = false;
    }
  });
  load();
}

async function load() {
  setMessage('Loading photographs…');
  try {
    const result = await request('/api/admin/launch-photos');
    photos = result.photos || [];
    render();
    setMessage(photos.length ? `${photos.length} photographs. Banner order follows the list from top to bottom.` : '');
  } catch (error) {
    setMessage(error.message);
  }
}
