/** صور توضيحية مولّدة محلياً للوضع التجريبي، بلا أي أصول خارجية. */

function svgDataUri(svg: string) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function vehiclePhoto(color: string, model: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300" viewBox="0 0 480 300">
  <rect width="480" height="300" fill="#E9EEF5"/>
  <rect y="222" width="480" height="78" fill="#D6DEE9"/>
  <path d="M0 252h480" stroke="#F8FAFC" stroke-width="4" stroke-dasharray="28 22"/>
  <ellipse cx="240" cy="232" rx="168" ry="14" fill="#AAB6C6" opacity="0.45"/>
  <path d="M76 188c8-34 30-52 68-58l38-38c10-10 22-14 38-14h72c16 0 28 5 38 16l34 38c28 6 44 24 48 56l4 28c1 10-6 17-16 17H88c-10 0-17-7-16-17z" fill="${color}"/>
  <path d="M182 130l30-30c5-5 11-7 18-7h60c9 0 15 3 21 9l26 28z" fill="#CBE4F2"/>
  <path d="M232 93v37" stroke="#8FA9BC" stroke-width="5"/>
  <path d="M88 182h304" stroke="#FFFFFF" stroke-opacity="0.35" stroke-width="6"/>
  <circle cx="150" cy="214" r="29" fill="#111827"/><circle cx="150" cy="214" r="14" fill="#CBD5E1"/>
  <circle cx="330" cy="214" r="29" fill="#111827"/><circle cx="330" cy="214" r="14" fill="#CBD5E1"/>
  <rect x="84" y="172" width="18" height="12" rx="4" fill="#FDE68A"/>
  <rect x="378" y="172" width="18" height="12" rx="4" fill="#FBBF24"/>
  <text x="240" y="278" text-anchor="middle" font-family="sans-serif" font-size="17" fill="#475569">${model}</text>
</svg>`;
  return svgDataUri(svg);
}

export function documentPlaceholder(title: string, tone: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="280" viewBox="0 0 420 280">
  <rect width="420" height="280" fill="#F4F7FB"/>
  <rect x="24" y="24" width="372" height="232" rx="14" fill="#FFFFFF" stroke="#DCE4EE" stroke-width="2"/>
  <rect x="24" y="24" width="372" height="46" rx="14" fill="${tone}"/>
  <circle cx="58" cy="47" r="12" fill="#FFFFFF" opacity="0.85"/>
  <rect x="82" y="40" width="164" height="14" rx="7" fill="#FFFFFF" opacity="0.85"/>
  <circle cx="92" cy="112" r="30" fill="#DDE5F0"/>
  <path d="M50 184c4-24 20-36 42-36s38 12 42 36" fill="#DDE5F0"/>
  <rect x="170" y="96" width="180" height="12" rx="6" fill="#D9E2EE"/>
  <rect x="170" y="122" width="140" height="12" rx="6" fill="#E5EBF3"/>
  <rect x="170" y="148" width="164" height="12" rx="6" fill="#E5EBF3"/>
  <rect x="44" y="210" width="332" height="10" rx="5" fill="#EDF1F6"/>
  <text x="210" y="52" text-anchor="middle" font-family="sans-serif" font-size="16" fill="#FFFFFF">${title}</text>
</svg>`;
  return svgDataUri(svg);
}
