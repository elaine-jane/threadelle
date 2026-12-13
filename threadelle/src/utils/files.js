// Check an uploaded file. Returns an error message, or '' if the file is fine.
export function checkFile(file) {
  if (!/\.(png|jpe?g|svg|pdf)$/i.test(file.name)) return 'That file type is not supported. Please use PNG, JPG, SVG or PDF.';
  if (file.size > 10 * 1024 * 1024) return 'That file is over 10 MB. Please choose a smaller one.';
  return '';
}

// The details we keep about a chosen file
export function describeFile(file) {
  return { name: file.name, size: file.size, url: URL.createObjectURL(file), img: /^image\//.test(file.type), file };
}

const MAX_SIDE = 800;          // pictures are shrunk to this size before saving
const MAX_LENGTH = 400000;     // and dropped if they are still too big for browser storage

function readFile(file, method) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader[method](file);
  });
}

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = source;
    setTimeout(() => reject(new Error('The picture took too long to load.')), 4000);
  });
}

// Make a small picture of an uploaded design so staff can look at it.
// Returns a data address that can be shown in <img>, or '' when no preview is possible (PDF files).
export async function makePreview(file) {
  try {
    if (/\.svg$/i.test(file.name)) {
      const url = 'data:image/svg+xml;utf8,' + encodeURIComponent(await readFile(file, 'readAsText'));
      return url.length <= MAX_LENGTH ? url : '';
    }
    if (/\.(png|jpe?g)$/i.test(file.name)) {
      const image = await loadImage(await readFile(file, 'readAsDataURL'));
      const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      const first = canvas.toDataURL(/\.png$/i.test(file.name) ? 'image/png' : 'image/jpeg', 0.82);
      if (first.length <= MAX_LENGTH) return first;
      const smaller = canvas.toDataURL('image/jpeg', 0.6);
      return smaller.length <= MAX_LENGTH ? smaller : '';
    }
  } catch {
    // no preview: the design still works, staff just see a file tile
  }
  return '';
}
