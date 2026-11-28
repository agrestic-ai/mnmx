const search = document.querySelector('.library-search');

if (search) {
  const query = search.querySelector('input');
  const clear = search.querySelector('.clear-search');
  const count = search.querySelector('.search-count');
  const empty = document.querySelector('.no-entries');
  const categoryLinks = [...document.querySelectorAll('[data-category-link]')];
  const groups = [...document.querySelectorAll('[data-category]')].map(section => ({
    section,
    category: section.dataset.category,
    entries: [...section.querySelectorAll('[data-entry]')].map(element => ({
      element,
      text: `${element.textContent} ${element.dataset.goalId} ${section.querySelector('h2').textContent}`.toLowerCase(),
    })),
  }));
  let category = 'all';

  function render() {
    const terms = query.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    let visible = 0;
    for (const group of groups) {
      let groupCount = 0;
      for (const { element, text } of group.entries) {
        const matches = (category === 'all' || category === group.category) && terms.every(term => text.includes(term));
        element.hidden = !matches;
        groupCount += Number(matches);
      }
      group.section.hidden = groupCount === 0;
      visible += groupCount;
    }
    for (const link of categoryLinks) {
      if (link.dataset.categoryLink === category) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    clear.hidden = query.value === '';
    count.textContent = visible === 1 ? '1 entry' : `${visible} entries`;
    empty.hidden = visible !== 0;
  }

  function restore() {
    const params = new URLSearchParams(location.search);
    const requested = params.get('category');
    category = groups.some(group => group.category === requested) ? requested : 'all';
    query.value = params.get('q') ?? '';
    render();
  }

  function update(method) {
    render();
    // Local HTML files can browse and filter without changing the file URL.
    if (location.protocol === 'file:') return;
    const url = new URL(location.href);
    if (category === 'all') url.searchParams.delete('category');
    else url.searchParams.set('category', category);
    if (query.value.trim()) url.searchParams.set('q', query.value.trim());
    else url.searchParams.delete('q');
    url.hash = '';
    if (url.href !== location.href) history[method](null, '', url);
  }

  search.hidden = false;
  restore();
  search.addEventListener('submit', event => event.preventDefault());
  query.addEventListener('input', () => update('replaceState'));
  clear.addEventListener('click', () => {
    query.value = '';
    query.focus();
    update('replaceState');
  });
  for (const link of categoryLinks) {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      category = link.dataset.categoryLink;
      update('pushState');
    });
  }
  window.addEventListener('popstate', restore);
}

for (const button of document.querySelectorAll('[data-copy]')) {
  const frame = button.closest('.code-frame');
  const code = frame.querySelector('code');
  const status = frame.nextElementSibling;
  button.hidden = false;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      status.textContent = 'Code copied.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      window.getSelection().removeAllRanges();
      window.getSelection().addRange(range);
      status.textContent = 'Code selected. Use your copy shortcut.';
    }
  });
}
