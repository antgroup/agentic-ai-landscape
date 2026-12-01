/* A small layout adapter; project cards and application behavior are upstream. */
(() => {
  let pending = false;
  function arrange() {
    pending = false;
    const seen = new Map();
    document.querySelectorAll('[class*="catTitleTextWrapper"]').forEach((title) => {
      const category = title.parentElement;
      const layer = title.textContent.trim() === 'Model Infrastructure' ? 'model' : 'agent';
      const scope = category.parentElement;
      const layers = seen.get(scope) || new Set();
      category.dataset.infraLayer = layer;
      if (!layers.has(layer)) {
        category.dataset.sectionHeading = layer === 'agent' ? 'Agent Infra' : 'Model Infra';
        layers.add(layer);
      } else delete category.dataset.sectionHeading;
      seen.set(scope, layers);
      const grid = category.lastElementChild;
      const columns = [...grid.children].flatMap((row) => [...row.children])
        .filter((column) => column.querySelector('[class*="subcatTitle"]'));
      if (!columns.length) return;
      grid.dataset.compactGrid = '';
      const width = grid.getBoundingClientRect().width;
      if (width < 1) return;
      const maxColumns = Math.max(1, Math.min(5, Math.floor(width / 225)));
      const rows = Math.ceil(columns.length / maxColumns);
      let cursor = 0;
      for (let row = 0; row < rows; row += 1) {
        const size = Math.floor(columns.length / rows) + (row < columns.length % rows ? 1 : 0);
        const batch = columns.slice(cursor, cursor + size);
        const counts = batch.map((column) => Math.max(1, column.querySelectorAll('[role="listitem"]').length));
        const total = counts.reduce((a, b) => a + b, 0);
        const minimum = Math.min(Math.floor(60 / size), Math.ceil(60 * 190 / width));
        const remaining = 60 - minimum * size;
        const raw = counts.map((count) => minimum + remaining * count / total);
        const spans = raw.map(Math.floor);
        let extra = 60 - spans.reduce((a, b) => a + b, 0);
        const order = raw.map((value, index) => ({ index, fraction: value - spans[index] }))
          .sort((a, b) => b.fraction - a.fraction);
        for (const { index } of order) { if (extra-- > 0) spans[index] += 1; }
        batch.forEach((column, index) => column.style.setProperty('--infra-span', spans[index]));
        cursor += size;
      }
    });
    // Native mobile sections use stable category IDs rather than side titles.
    document.querySelectorAll('[id^="card_agent-"], [id^="card_model-infrastructure--"]').forEach((section) => {
      const layer = section.id.startsWith('card_model-') ? 'model' : 'agent';
      section.dataset.infraLayer = layer;
      section.dataset.mobileInfra = '';
      const heading = section.previousElementSibling;
      if (heading && ['Agent Application', 'Agent Framework', 'Agent Runtime Infra', 'Model Infrastructure']
        .includes(heading.textContent.trim())) {
        heading.dataset.infraLayer = layer;
        heading.dataset.mobileInfra = '';
      }
    });
  }
  function schedule() {
    if (!pending) { pending = true; requestAnimationFrame(arrange); }
  }
  const start = () => {
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', schedule);
    schedule();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
