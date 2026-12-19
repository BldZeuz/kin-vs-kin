export const FAMILY_COLORS = {
  tomato: { hex: '#c8331f', ink: '#fbf5e6', trim: '#f0b429', label: 'Tomato' },
  blue: { hex: '#2b5c8a', ink: '#fbf5e6', trim: '#e2583f', label: 'Blue' },
  mustard: { hex: '#e6a91f', ink: '#17100b', trim: '#2f7a5b', label: 'Mustard' },
  bottle: { hex: '#2f7a5b', ink: '#fbf5e6', trim: '#f0b429', label: 'Green' },
  plum: { hex: '#70355a', ink: '#fbf5e6', trim: '#8fbfb4', label: 'Plum' },
}
export const paint = (name) => FAMILY_COLORS[name] ?? FAMILY_COLORS.tomato
