// Regras do app. O código está na pasta lib/; aqui ficam os nomes para importar.
export {
  LOOKS,
  EFFECTS,
  installSteps,
  COLORS,
  BUBBLES,
  STYLES,
  parsePrefs,
} from './lib/ajustes.js';
export {
  byStreaming,
  spotifyLinks,
  normalize,
  mergeCatalog,
  filterShows,
  sortShows,
  isNew,
} from './lib/busca.js';
export {
  parseScore,
  bestRatings,
  omdbError,
  ratingsFromOmdb,
} from './lib/notas.js';
export {
  cleanDismissed,
  cleanSaved,
  cleanLists,
  THEME_EMOJIS,
  THEME_COLORS,
  parseBackup,
  correctionFor,
  REPEATED,
  keptId,
  moveRepeated,
  dropSeen,
} from './lib/salvos.js';
export {
  PLATFORMS,
  COUNTRIES,
  countryName,
  isMovie,
  isDorama,
  byMode,
  genreLabel,
  genreKey,
  categoriesOf,
} from './lib/titulos.js';
