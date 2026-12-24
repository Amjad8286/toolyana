/** Sizing presets shared by the image tools. Edit sizes here only. */

export const ASPECT_RATIOS = [
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '9:16', label: '9:16', ratio: 9 / 16 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
  { id: '3:2', label: '3:2', ratio: 3 / 2 },
  { id: '2:3', label: '2:3', ratio: 2 / 3 },
] as const;

export const DEVICE_WIDTHS = [
  { id: 'desktop', label: 'Desktop', width: 1920 },
  { id: 'email', label: 'Email', width: 768 },
  { id: 'tablet', label: 'Tablet', width: 768 },
  { id: 'mobile', label: 'Mobile', width: 320 },
] as const;

export const SOCIAL_PRESETS = [
  { id: 'instagram-post', label: 'Instagram post', width: 1080, height: 1080 },
  { id: 'instagram-story', label: 'Instagram story', width: 1080, height: 1920 },
  { id: 'facebook-post', label: 'Facebook post', width: 1200, height: 630 },
  { id: 'facebook-story', label: 'Facebook story', width: 1080, height: 1920 },
  { id: 'x-post', label: 'X post', width: 1200, height: 675 },
  { id: 'pinterest-pin', label: 'Pinterest pin', width: 1000, height: 1500 },
  { id: 'linkedin-post', label: 'LinkedIn post', width: 1200, height: 627 },
] as const;

export type AspectRatioId = (typeof ASPECT_RATIOS)[number]['id'];
export type DeviceId = (typeof DEVICE_WIDTHS)[number]['id'];
export type SocialPresetId = (typeof SOCIAL_PRESETS)[number]['id'];
