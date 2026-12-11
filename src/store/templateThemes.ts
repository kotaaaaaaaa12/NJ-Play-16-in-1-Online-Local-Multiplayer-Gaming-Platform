export const TEMPLATE_THEMES_LIST = [
  {
    key: 'default',
    name: 'Frosted Teal',
    desc: 'The new frosted-glass look: soft mint backdrop, translucent white panels and a teal accent.',
    price: 0,
    // v1.2.14: preview classes use explicit colors — slate classes would
    // be palette-inverted inside the lobby and render the swatch wrong.
    previewClass: 'bg-[#E0F2F1] border-white text-[#0f766e]'
  },
  {
    key: 'light',
    name: 'Clean Light',
    desc: 'Bright minimal white glass with excellent readability.',
    price: 10000,
    previewClass: 'bg-white border-[#e2e8f0] text-[#0f172a]'
  },
  {
    key: 'glass',
    name: 'Glass UI',
    desc: 'Saturated frosted teal — the reference look turned up, with deeper glass tints.',
    price: 15000,
    previewClass: 'bg-[#5eead4] border-white text-[#134e4a]'
  },
  {
    key: 'cyber',
    name: 'Cyber Neon',
    desc: 'Dark gaming interface illuminated with electric cyan lighting.',
    price: 20000,
    previewClass: 'bg-black border-cyan-500 text-cyan-300'
  },
  {
    key: 'royal',
    name: 'Royal Gold',
    desc: 'Luxury black interface decorated with gold accents.',
    price: 25000,
    previewClass: 'bg-neutral-950 border-yellow-500 text-yellow-300'
  },
  {
    key: 'wooden-oak',
    name: 'Classic Oak Wood',
    desc: 'Warm honey-gold oak timber theme with golden brass borders and custom serif fonts.',
    price: 30000,
    previewClass: 'bg-[#4a2f1b] border-[#8b5a2b] text-[#ffebcd]'
  },
  {
    key: 'wooden-walnut',
    name: 'Dark Walnut Wood',
    desc: 'Rich deep chocolate walnut timber theme with premium copper borders and custom serif fonts.',
    price: 35000,
    previewClass: 'bg-[#2b190f] border-[#50311e] text-[#eeddc5]'
  },
  {
    key: 'wooden-mahogany',
    name: 'Royal Mahogany Wood',
    desc: 'Regal reddish-brown mahogany wood theme with gold boundaries and custom serif fonts.',
    price: 40000,
    previewClass: 'bg-[#3b1414] border-[#732222] text-[#faebd7]'
  },
  {
    key: 'wooden-pine',
    name: 'Rustic Pine Wood',
    desc: 'Cozy honey-amber forest pine timber theme with soft wooden boundaries and custom serif fonts.',
    price: 45000,
    previewClass: 'bg-[#553e25] border-[#8b7355] text-[#fffdd0]'
  },
  {
    key: 'wooden-ebony',
    name: 'Ebony Timber Wood',
    desc: 'Mystical charcoal-black polished ebony wood theme with dark boundaries and custom serif fonts.',
    price: 50000,
    previewClass: 'bg-[#1a1919] border-[#333232] text-[#e5e5e5]'
  },
  {
    key: 'liquid-glass',
    name: 'Liquid Glass',
    desc: "Apple's iOS 26 Liquid Glass: ultra-translucent panels floating over a vivid wallpaper, with specular highlights and a rippling glow.",
    price: 60000,
    previewClass: 'bg-gradient-to-br from-violet-500 via-fuchsia-400 to-cyan-400 border-white text-white'
  },
];
