export function Splat({ size, className = '', style }) {
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} className={className} style={style} aria-hidden="true">
      <path fill="#c8331f" d="M96 22c16-10 20 20 34 22s26-24 36-10-16 28-10 42 36 6 34 24-32 10-36 24 22 28 8 40-28-12-42-6-4 38-22 36-10-32-24-36-30 24-42 10 14-28 6-42-36-4-34-22 30-8 36-22-18-32-4-42 26 14 38 8 10-18 22-26z" />
      <path fill="#e2583f" d="M70 78c20-22 52-18 62 4s-8 48-32 50-48-32-30-54z" />
      <g fill="#f3c65b"><ellipse cx="86" cy="92" rx="5" ry="8" /><ellipse cx="110" cy="86" rx="5" ry="8" transform="rotate(40 110 86)" /><ellipse cx="116" cy="112" rx="5" ry="8" transform="rotate(-30 116 112)" /><ellipse cx="94" cy="118" rx="5" ry="8" transform="rotate(20 94 118)" /></g>
      <g fill="#c8331f"><circle cx="20" cy="40" r="8" /><circle cx="182" cy="150" r="10" /><circle cx="60" cy="186" r="6" /><circle cx="186" cy="56" r="5" /></g>
    </svg>
  )
}

export function Tomato({ size }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <path d="M50 24c30-14 46 6 44 30S74 92 50 92 8 78 6 54s14-44 44-30z" fill="#c8331f" />
      <path d="M50 28 34 14l14 4 4-12 6 13 16-3-16 12 8 12-16-7-15 8z" fill="#1f4d3a" />
    </svg>
  )
}
