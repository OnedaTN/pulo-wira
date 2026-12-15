// Map themes: the layout and rules never change, only the look (palette tweaks, extra decoration, light, weather).
// Pick with ?tema=<id>. Event or cosmetic themes (17 Agustus, Lebaran, musim hujan, Sekaten) plug in here later.
export const THEMES = {
  dasar: { name: 'Pulau Nusa', grade: null, light: null, weather: null, decorate: null },
};
export function getTheme(params) { return THEMES[params.get('tema')] || THEMES.dasar; }
