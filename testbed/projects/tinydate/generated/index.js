const pad = (value, width) => String(value).padStart(width, '0');

const builtins = Object.freeze({
  YYYY: date => pad(date.getFullYear(), 4),
  YY: date => pad(date.getFullYear() % 100, 2),
  MM: date => pad(date.getMonth() + 1, 2),
  DD: date => pad(date.getDate(), 2),
  HH: date => pad(date.getHours(), 2),
  mm: date => pad(date.getMinutes(), 2),
  ss: date => pad(date.getSeconds(), 2),
  fff: date => pad(date.getMilliseconds(), 3),
});

/** Build a reusable local-time formatter. */
export default function tinydate(pattern, customDictionary = {}) {
  // A null prototype prevents inherited Object properties becoming tokens.
  const dictionary = Object.assign(Object.create(null), builtins, customDictionary);
  return (date = new Date()) => pattern.replace(/\{([^{}]+)\}/g, (_, token) => {
    const format = dictionary[token];
    if (typeof format !== 'function') {
      throw new TypeError(`Unknown date token: ${token}`);
    }
    return format(date);
  });
}
