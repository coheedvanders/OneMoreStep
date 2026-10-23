// Development-only switches, read once from the page URL.
//   ?debug     show physics bodies and a state readout
//   ?pet=choco start with a given pet (see petSelectionStore)
//   ?room=2    start the playground in a given test room (1-based)
//   ?dev       show the dev buttons in a production build
//   ?editor    open the World Generator (dev server only; it saves through it)
//   ?random    pet selection's START opens the random run (dev builds or with ?dev)
const params = new URLSearchParams(window.location.search);

export const DEV_FLAGS = {
  showBodies: params.has('debug'),
  showReadout: params.has('debug'),
  devTools: import.meta.env.DEV || params.has('dev'),
  petOverride: params.get('pet'),
  roomOverride: params.get('room'),
  editor: import.meta.env.DEV && params.has('editor'),
  randomRun: (import.meta.env.DEV || params.has('dev')) && params.has('random'),
} as const;
