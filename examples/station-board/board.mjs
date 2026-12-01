// Public entry point for the example: node board.mjs STATION > board.svg
import {readFileSync} from 'node:fs';

const stations = JSON.parse(readFileSync(new URL('./dispatch.json', import.meta.url), 'utf8'));
const station = process.argv[2];
if (!Object.hasOwn(stations, station)) throw Error('Choose a station from the dispatch sheet');
const {destination, platform} = stations[station];
function escapeText(value) {
  return String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}
console.log(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="96" viewBox="0 0 320 96">
  <rect width="320" height="96" rx="8" fill="#172935"/>
  <g font-family="sans-serif" fill="white">
    <text x="12" y="34" font-size="24">${escapeText(destination)}</text>
    <rect x="12" y="51" width="140" height="32" rx="4" fill="#f7d672"/>
    <text x="20" y="74" font-size="20" fill="#172935">Platform ${escapeText(platform)}</text>
  </g>
</svg>`);
