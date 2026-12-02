// Turns one Wrapped card into a PNG and hands it to the phone's share sheet, or
// downloads it where sharing files isn't supported (most desktops).
// Elements marked data-no-capture (progress bar, buttons) are left out of the image.
export async function shareCard(node: HTMLElement, fileName: string): Promise<'shared' | 'saved' | 'cancelled'> {
  const { toBlob } = await import('html-to-image');
  const blob = await toBlob(node, {
    pixelRatio: 3,
    cacheBust: true,
    filter: (n) => !(n instanceof HTMLElement && n.dataset.noCapture !== undefined),
  });
  if (!blob) throw new Error('The card could not be turned into an image.');
  const file = new File([blob], `${fileName}.png`, { type: 'image/png' });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: fileName });
      return 'shared';
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return 'cancelled';
      // Share sheet failed for another reason: fall through to a download.
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return 'saved';
}
