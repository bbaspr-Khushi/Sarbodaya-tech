export type VideoRenderInfo =
  | {
      kind: 'iframe';
      provider: 'youtube' | 'vimeo';
      embedUrl: string;
      originalUrl: string;
    }
  | {
      kind: 'video';
      srcUrl: string;
      originalUrl: string;
    }
  | {
      kind: 'external';
      hrefUrl: string;
      originalUrl: string;
    }
  | { kind: 'none' };

const YOUTUBE_STANDARD_HOSTS = new Set([
  'www.youtube.com',
  'youtube.com',
  'm.youtube.com',
  'www.youtube-nocookie.com',
  'youtube-nocookie.com',
]);

const YOUTUBE_SHORT_HOSTS = new Set(['youtu.be', 'www.youtu.be']);

const VIMEO_MAIN_HOSTS = new Set(['vimeo.com', 'www.vimeo.com']);

const YOUTUBE_ID_PATTERN = /^[a-zA-Z0-9_-]{6,20}$/;
const VIMEO_ID_PATTERN = /^\d{4,15}$/;
const DIRECT_VIDEO_PATH_PATTERN = /\.(mp4|webm|ogg)$/i;

function extractYouTubeVideoId(parsed: URL, host: string): string | null {
  const segments = parsed.pathname.split('/').filter(Boolean);

  if (YOUTUBE_STANDARD_HOSTS.has(host)) {
    if (segments.length === 1 && segments[0] === 'watch') {
      const watchId = parsed.searchParams.get('v')?.trim() ?? '';
      return YOUTUBE_ID_PATTERN.test(watchId) ? watchId : null;
    }

    if (
      segments.length === 2 &&
      (segments[0] === 'embed' || segments[0] === 'shorts' || segments[0] === 'live')
    ) {
      const segmentId = segments[1].trim();
      return YOUTUBE_ID_PATTERN.test(segmentId) ? segmentId : null;
    }

    return null;
  }

  if (YOUTUBE_SHORT_HOSTS.has(host)) {
    if (segments.length === 1) {
      const shortId = segments[0].trim();
      return YOUTUBE_ID_PATTERN.test(shortId) ? shortId : null;
    }
    return null;
  }

  return null;
}

function extractVimeoVideoId(parsed: URL, host: string): string | null {
  const segments = parsed.pathname.split('/').filter(Boolean);

  if (VIMEO_MAIN_HOSTS.has(host)) {
    if (segments.length === 1 && VIMEO_ID_PATTERN.test(segments[0])) {
      return segments[0];
    }
    if (segments.length === 2 && segments[0] === 'video' && VIMEO_ID_PATTERN.test(segments[1])) {
      return segments[1];
    }
    return null;
  }

  if (host === 'player.vimeo.com') {
    if (segments.length === 2 && segments[0] === 'video' && VIMEO_ID_PATTERN.test(segments[1])) {
      return segments[1];
    }
    return null;
  }

  return null;
}

/**
 * Strictly parses lesson video URLs into safe embed/playback metadata.
 * - Allows only HTTPS URLs without embedded credentials.
 * - Validates YouTube (watch, youtu.be, shorts, live, embed) and Vimeo (with or without trailing slash).
 * - Rejects malformed provider URLs and never produces an iframe for untrusted hosts.
 */
export function resolveSafeVideo(rawUrl?: string): VideoRenderInfo {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { kind: 'none' };
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { kind: 'none' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { kind: 'none' };
  }

  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
    return { kind: 'none' };
  }

  const host = parsed.hostname.toLowerCase();
  const normalizedOriginal = parsed.toString();

  if (YOUTUBE_STANDARD_HOSTS.has(host) || YOUTUBE_SHORT_HOSTS.has(host)) {
    const youtubeId = extractYouTubeVideoId(parsed, host);
    if (!youtubeId) {
      return { kind: 'none' };
    }
    return {
      kind: 'iframe',
      provider: 'youtube',
      embedUrl: `https://www.youtube-nocookie.com/embed/${youtubeId}`,
      originalUrl: normalizedOriginal,
    };
  }

  if (VIMEO_MAIN_HOSTS.has(host) || host === 'player.vimeo.com') {
    const vimeoId = extractVimeoVideoId(parsed, host);
    if (!vimeoId) {
      return { kind: 'none' };
    }
    return {
      kind: 'iframe',
      provider: 'vimeo',
      embedUrl: `https://player.vimeo.com/video/${vimeoId}`,
      originalUrl: normalizedOriginal,
    };
  }

  if (DIRECT_VIDEO_PATH_PATTERN.test(parsed.pathname)) {
    return {
      kind: 'video',
      srcUrl: normalizedOriginal,
      originalUrl: normalizedOriginal,
    };
  }

  return {
    kind: 'external',
    hrefUrl: normalizedOriginal,
    originalUrl: normalizedOriginal,
  };
}
