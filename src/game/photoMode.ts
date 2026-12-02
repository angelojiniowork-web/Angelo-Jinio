export function sanitizePhotoSlug(label: string): string {
  const slug = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'scene';
}

export function buildScreenshotFilename(zoneName: string, now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = [
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
  ].join('') +
    '-' +
    [pad(now.getHours()), pad(now.getMinutes()), pad(now.getSeconds())].join('');

  return `arkys-journey-${sanitizePhotoSlug(zoneName)}-${stamp}.png`;
}

export function shouldShowWorldGuide(options: {
  allMilestonesCompleted: boolean;
  isVictory: boolean;
  showLetterModal: boolean;
  isPhotoMode: boolean;
}): boolean {
  return (
    !options.allMilestonesCompleted &&
    !options.isVictory &&
    !options.showLetterModal &&
    !options.isPhotoMode
  );
}

export function triggerImageDownload(dataUrl: string, filename: string): void {
  if (!dataUrl || typeof document === 'undefined') return;
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
