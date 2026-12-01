export const stores = [
  { name: 'apple', label: 'Download on the App Store', image: '/app-store-badge.png', url: 'https://apps.apple.com/us/app/mesmer-hypnosis-sleep-calm/id6752903286' },
  { name: 'google', label: 'Get it on Google Play', image: '/google-play-badge.png', url: 'https://play.google.com/store/apps/details?id=com.mesmerhypnosis.ambitiousdesignlab' }
];

export function deviceStore() {
  if (/android/i.test(navigator.userAgent)) return stores[1];
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return stores[0];
}
