/* A small layout adapter; project cards and application behavior are upstream. */
(() => {
  const itemByName = new Map((window.baseDS?.items ?? []).map((item) => [item.name, item]));
  const featuredByName = new Map((window.baseDS?.items ?? []).filter((item) => item.featured?.label)
    .map((item) => [item.name, item.featured.label]));
  const antGroupByName = new Map((window.baseDS?.items ?? []).filter((item) => item.antGroup)
    .map((item) => [item.name, item.antGroup]));
  const shortFoundation = { 'PyTorch Foundation': 'PyTorch', 'Farama Foundation': 'Farama', 'Linux Foundation': 'Linux Fdn.' };
  let pending = false;

  function allocate(counts, minimumColumns, budget) {
    // Give each category enough columns for the shortest shared row height.
    let spans;
    for (let height = 1; height <= Math.max(...counts); height += 1) {
      spans = counts.map((count) => Math.max(minimumColumns, Math.ceil(count / height)));
      if (spans.reduce((sum, span) => sum + span, 0) <= budget) break;
    }
    const unused = budget - spans.reduce((sum, span) => sum + span, 0);
    const total = counts.reduce((sum, count) => sum + count, 0);
    let countSoFar = 0;
    return spans.map((span, index) => {
      const before = Math.round(unused * countSoFar / total);
      countSoFar += counts[index];
      return span + Math.round(unused * countSoFar / total) - before;
    });
  }

  function fitTiles(list, target, aspect, gap) {
    // Every ordinary project uses the same size at the current viewport/zoom.
    // Let the grid change its column count rather than resizing each category.
    const tile = Math.round(target);
    list.style.setProperty('--card-size-width', `${tile}px`);
    list.style.setProperty('--card-size-height', `${Math.round(tile * aspect)}px`);
    list.style.setProperty('--card-gap', `${gap}px`);
  }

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
      const style = getComputedStyle(grid);
      const width = grid.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      if (width < 1) return;
      const gap = parseFloat(style.columnGap) || 0;
      const baseTile = parseFloat(style.getPropertyValue('--card-size-width')) || 65;
      const aspect = (parseFloat(style.getPropertyValue('--card-size-height')) || 60) / baseTile;
      const tile = Math.round(baseTile * 0.88 * Math.min(1.42, Math.max(1, (document.documentElement.clientWidth - 96) / 1340)));
      const tileGap = parseFloat(style.getPropertyValue('--card-gap')) || 5;
      const padding = parseFloat(style.getPropertyValue('--infra-items-padding')) || 8;
      const minimumColumns = 2;
      const minimumWidth = Math.max(156, minimumColumns * tile + tileGap + padding * 2);
      const maxColumns = Math.max(1, Math.min(width >= 1800 ? 4 : 3, Math.floor((width + gap) / (minimumWidth + gap))));
      const rows = Math.ceil(columns.length / maxColumns);
      let cursor = 0;
      const tilesToFit = [];
      for (let row = 0; row < rows; row += 1) {
        const size = Math.floor(columns.length / rows) + (row < columns.length % rows ? 1 : 0);
        const batch = columns.slice(cursor, cursor + size);
        const lists = batch.map((column) => column.querySelector('[role="list"]'));
        const counts = lists.map((list) => Math.max(1, list?.children.length ?? 0));
        // Allocate whole tile columns, not fractional category widths. Share
        // the sub-tile remainder across internal gaps instead of leaving a
        // tall empty strip at the right edge of each category.
        const slots = Math.max(size * minimumColumns, Math.floor(
          (width - gap * (size - 1) - padding * 2 * size + tileGap * size) / (tile + tileGap),
        ));
        const spans = allocate(counts, minimumColumns, slots);
        const internalGaps = slots - size;
        const fittedGap = internalGaps > 0
          ? (width - gap * (size - 1) - padding * 2 * size - slots * tile) / internalGaps
          : tileGap;
        let offset = 0;
        batch.forEach((column, index) => {
          const columnWidth = spans[index] * tile + (spans[index] - 1) * fittedGap + padding * 2;
          column.style.setProperty('--infra-row', row + 1);
          column.style.setProperty('--infra-width', `${columnWidth}px`);
          column.style.setProperty('--infra-offset', `${offset}px`);
          offset += columnWidth + gap;
          if (lists[index]) tilesToFit.push([lists[index], fittedGap]);
        });
        cursor += size;
      }
      tilesToFit.forEach(([list, fittedGap]) => fitTiles(list, tile, aspect, fittedGap));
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
    document.querySelectorAll('[id^="card_"] > [role="list"] > [role="listitem"] > button[aria-label^="Open "]').forEach((button) => {
      const name = button.getAttribute('aria-label').slice(5, -5);
      const label = featuredByName.get(name);
      if (!label || button.querySelector('[data-foundation-caption]')) return;
      button.parentElement.dataset.foundationTile = '';
      const caption = document.createElement('span');
      caption.dataset.foundationCaption = '';
      caption.textContent = shortFoundation[label] ?? label;
      caption.title = label;
      button.append(caption);
    });
    document.querySelectorAll('main .bigCard [class*="legend"]').forEach((caption) => {
      const label = caption.title || caption.textContent;
      if (!shortFoundation[label] || caption.title) return;
      caption.title = label;
      caption.setAttribute('aria-label', label);
      caption.textContent = shortFoundation[label];
    });
    document.querySelectorAll('[data-compact-grid] [role="listitem"], [id^="card_"] > [role="list"] > [role="listitem"]').forEach((tile) => {
      const name = tile.getAttribute('aria-label') ??
        tile.querySelector('button[aria-label^="Open "]')?.getAttribute('aria-label')?.slice(5, -5) ??
        tile.querySelector('img[alt$=" logo"]')?.alt.slice(0, -5);
      const item = itemByName.get(name);
      if (item && Number.isFinite(item.displayOrder)) tile.style.order = String(item.displayOrder);
      if (tile.hasAttribute('data-antgroup-tile')) return;
      const ant = antGroupByName.get(name);
      if (!ant) return;
      tile.dataset.antgroupTile = '';
      const caption = document.createElement('span');
      caption.dataset.antgroupCaption = '';
      caption.textContent = 'antgroup';
      if (ant.foundations.length) caption.title = ['antgroup', ...ant.foundations].join(' · ');
      tile.append(caption);
    });
  }
  function schedule() {
    if (!pending) { pending = true; requestAnimationFrame(arrange); }
  }
  const start = () => {
    new MutationObserver((records) => {
      if (records.some(({ type, target }) => type === 'childList' || /\bzoom-\d+\b/.test(target.className))) schedule();
    }).observe(document.body, { childList: true, subtree: true, attributeFilter: ['class'] });
    window.addEventListener('resize', schedule);
    schedule();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
