const pad = (value, width) => String(value).padStart(width, '0');

const builtins = {
  YYYY: date => pad(date.getFullYear(), 4),
  YY: date => pad(date.getFullYear() % 100, 2),
  MM: date => pad(date.getMonth() + 1, 2),
  DD: date => pad(date.getDate(), 2),
  HH: date => pad(date.getHours(), 2),
  mm: date => pad(date.getMinutes(), 2),
  ss: date => pad(date.getSeconds(), 2),
  fff: date => pad(date.getMilliseconds(), 3)
};

/** Build a reusable local-time formatter. Tokens are written in braces. */
export default function tinydate(pattern, customDictionary = {}) {
  const dictionary = { ...builtins, ...customDictionary };
  return function render(date = new Date()) {
    return pattern.replace(/\{([^{}]*)\}/g, (whole, token) => {
      const formatter = dictionary[token];
      if (typeof formatter !== 'function') {
        throw new TypeError(`Unknown date token: ${token}`);
      }
      return String(formatter(date));
    });
  };
}
