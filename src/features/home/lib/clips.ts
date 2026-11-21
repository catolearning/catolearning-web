// The screen recordings of the real site, played by the hero's laptop and "How it works"
// (public/assets/how-it-works). nginx lets browsers keep these files a year (immutable) and next/image keeps resized posters a
// week, both by URL, so a re-recorded clip gets a new file name: bump CLIP_VERSION and rename the files.
const CLIP_VERSION = 'v2';

export const clip = (name: 'find' | 'enroll' | 'learn' | 'learn-phone' | 'practise') => ({
  video: `/assets/how-it-works/${name}-${CLIP_VERSION}.mp4`,
  poster: `/assets/how-it-works/${name}-${CLIP_VERSION}.webp`,
});
