function readPath(value, path) {
  const parts = Array.isArray(path) ? path : String(path).split('.');
  for (const part of parts) {
    if (value == null) return undefined;
    value = value[part];
  }
  return value;
}

function interpolate(template, params) {
  // Accept the conventional {path} form and {{path}} as a harmless variant.
  return template.replace(/\{\{?\s*([^{}]*?)\s*\}?\}/g, (_match, path) => {
    const value = readPath(params, path.trim());
    return value == null ? '' : String(value);
  });
}

export default function rosetta(initialDictionary) {
  const dictionaries = initialDictionary && typeof initialDictionary === 'object'
    ? { ...initialDictionary }
    : {};
  let selectedLocale = '';

  function locale(lang) {
    if (lang) {
      selectedLocale = lang;
      return selectedLocale;
    }
    return selectedLocale;
  }

  function set(lang, table) {
    const current = dictionaries[lang];
    if (current && typeof current === 'object' && table && typeof table === 'object') {
      Object.assign(current, table);
    } else {
      dictionaries[lang] = table && typeof table === 'object' ? { ...table } : {};
    }
  }

  function table(lang) {
    return dictionaries[lang];
  }

  function t(key, params, lang) {
    const active = lang || selectedLocale;
    if (!active || !Object.prototype.hasOwnProperty.call(dictionaries, active)) return '';
    const value = readPath(dictionaries[active], key);
    if (value === undefined) return '';
    if (typeof value === 'function') return value(params);
    if (typeof value !== 'string') return value;
    return interpolate(value, params);
  }

  return { locale, set, table, t };
}
