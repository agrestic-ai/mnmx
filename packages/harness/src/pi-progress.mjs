import {StringDecoder} from 'node:string_decoder';
import {hash} from './storage.mjs';

// Pi's turn_end contains one completed model response and its tool results.
// Ignore provider-assigned call IDs when comparing consecutive read operations.
export function piReviewProgress(limit) {
  const decoder = new StringDecoder('utf8');
  let partial = '', previous, finalText;
  function record(event, activity) {
    if (event.type === 'turn_start') activity.lastTurnStarted = new Date().toISOString();
    if (event.type !== 'turn_end' || event.message?.role !== 'assistant') return;
    activity.completedTurns = (activity.completedTurns ?? 0) + 1;
    const content = event.message.content;
    const calls = content.filter(part => part.type === 'toolCall');
    finalText = content.filter(part => part.type === 'text').map(part => part.text).join('');
    const results = event.toolResults ?? [];
    const signature = calls.length && calls.length === results.length && calls.every(c => ['read','grep','find','ls'].includes(c.name))
      ? hash(JSON.stringify([calls.map(c => [c.name,c.arguments]), results.map(r => [r.isError,r.content])])) : null;
    activity.repeatedReadTurns = signature ? (previous === signature ? activity.repeatedReadTurns + 1 : 1) : 0;
    previous = signature;
    if (activity.repeatedReadTurns >= limit) throw Error('Reviewer repeated identical read calls and results for ' + limit + ' consecutive turns');
  }
  return {
    observe(chunk, activity) {
      const lines = (partial + decoder.write(chunk)).split('\n');
      partial = lines.pop();
      for (const line of lines) if (line.trim()) record(JSON.parse(line), activity);
    },
    response() {
      if (partial.trim() || !finalText) throw Error('Incomplete Pi JSON event stream. Inspect stdout.log.');
      return JSON.parse(finalText);
    },
  };
}
