import { createEditionUI } from './edition-ui.js';

const { React, createRoot } = window.__buyReact;
const store = {
  get() {
    return { edition: 'english', ready: true, mode: '3d', activeSpread: 0 };
  },
  set() {}
};

function useBook(select) {
  return select(store.get());
}

const { Purchase } = createEditionUI(React, store, useBook);
createRoot(document.getElementById('buy-root')).render(
  React.createElement(React.StrictMode, null, React.createElement(Purchase))
);
