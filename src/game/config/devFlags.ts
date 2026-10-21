// Development-only switches, read once from the page URL.
//   ?debug     show physics bodies and a state readout
//   ?pet=choco start with a given pet (see petSelectionStore)
//   ?dev       show the dev pet toggle in a production build
const params = new URLSearchParams(window.location.search);

export const DEV_FLAGS = {
  showBodies: params.has('debug'),
  showReadout: params.has('debug'),
  petToggle: import.meta.env.DEV || params.has('dev'),
  petOverride: params.get('pet'),
} as const;
