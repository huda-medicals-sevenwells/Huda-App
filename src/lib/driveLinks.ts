const DRIVE_FILE_ID_REGEX = /^([a-zA-Z0-9_-]{10,80})$/;

export function extractDriveFileId(rawUrl: string): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname !== 'drive.google.com') return null;

    const pathMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{10,80})/);
    if (pathMatch && DRIVE_FILE_ID_REGEX.test(pathMatch[1])) {
      return pathMatch[1];
    }

    const idParam = parsed.searchParams.get('id');
    if (idParam && DRIVE_FILE_ID_REGEX.test(idParam)) {
      return idParam;
    }
  } catch {
    return null;
  }
  return null;
}

export function buildDrivePreviewUrl(rawUrl: string): string {
  const id = extractDriveFileId(rawUrl);
  return id ? `https://drive.google.com/file/d/${id}/preview` : '';
}

export function buildDriveDownloadUrl(rawUrl: string): string {
  const id = extractDriveFileId(rawUrl);
  return id ? `https://drive.google.com/uc?export=download&id=${id}` : '';
}
