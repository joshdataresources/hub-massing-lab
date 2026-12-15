/** Hands a file to the browser to save. The page is one HTML file, so there is no server behind it. */
export function download(blob, name) {
  const url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Safari reads the file after the click returns
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export const svgBlob = (text) => new Blob([text], { type: 'image/svg+xml;charset=utf-8' });

/** 1.6 MB, or 927 KB under a megabyte. */
export const sizeText = (bytes) =>
  bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`;

/** Dark in the app's own theme, which follows the device unless the page sets data-theme. */
export const isDark = () => {
  const t = document.documentElement.dataset.theme;
  return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
};
