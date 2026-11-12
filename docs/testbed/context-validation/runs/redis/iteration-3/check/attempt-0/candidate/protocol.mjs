const CRLF = Buffer.from('\r\n');
const MAX_BULK = 512 * 1024 * 1024;
const MAX_ARGUMENTS = 1024 * 1024;
const MAX_LINE = 64 * 1024;

export const nullArray = Symbol('null array');

export class ReplyError extends Error {}

export class ProtocolError extends Error {}

export function encodeReply(reply) {
  const chunks = [];

  function append(value) {
    if (Buffer.isBuffer(value)) {
      chunks.push(Buffer.from(`$${value.length}\r\n`), value, CRLF);
    } else if (Array.isArray(value)) {
      chunks.push(Buffer.from(`*${value.length}\r\n`));
      for (const element of value) append(element);
    } else if (value instanceof ReplyError) {
      chunks.push(Buffer.from(`-${value.message}\r\n`));
    } else if (value === nullArray) {
      chunks.push(Buffer.from('*-1\r\n'));
    } else if (value === null) {
      chunks.push(Buffer.from('$-1\r\n'));
    } else if (typeof value === 'bigint' || typeof value === 'number') {
      chunks.push(Buffer.from(`:${value}\r\n`));
    } else {
      chunks.push(Buffer.from(`+${value}\r\n`));
    }
  }

  append(reply);
  return chunks.length === 1 ? chunks[0] : Buffer.concat(chunks);
}

function parseSize(line, limit, label) {
  const value = line.subarray(1).toString('latin1');
  if (!/^(?:0|-1|[1-9][0-9]*)$/.test(value) || Number(value) > limit) {
    throw new ProtocolError(`invalid ${label} length`);
  }
  return Number(value);
}

export class RequestReader {
  #buffer = Buffer.alloc(4096);
  #start = 0;
  #end = 0;
  #remaining = 0;
  #bulkSize = null;
  #arguments = [];

  append(chunk) {
    if (this.#start === this.#end) {
      this.#start = 0;
      this.#end = 0;
      if (this.#buffer.length > 1024 * 1024) this.#buffer = Buffer.alloc(4096);
    }

    if (this.#end + chunk.length > this.#buffer.length) {
      const unread = this.#end - this.#start;
      const needed = unread + chunk.length;
      if (needed > this.#buffer.length) {
        const expanded = Buffer.allocUnsafe(Math.max(needed, this.#buffer.length * 2));
        this.#buffer.copy(expanded, 0, this.#start, this.#end);
        this.#buffer = expanded;
      } else {
        this.#buffer.copy(this.#buffer, 0, this.#start, this.#end);
      }
      this.#start = 0;
      this.#end = unread;
    }

    chunk.copy(this.#buffer, this.#end);
    this.#end += chunk.length;
  }

  #line() {
    const lineEnd = this.#buffer.subarray(0, this.#end).indexOf(CRLF, this.#start);
    if (lineEnd === -1) {
      if (this.#end - this.#start > MAX_LINE) throw new ProtocolError('request line too long');
      return null;
    }
    if (lineEnd - this.#start > MAX_LINE) throw new ProtocolError('request line too long');
    const line = this.#buffer.subarray(this.#start, lineEnd);
    this.#start = lineEnd + 2;
    return line;
  }

  next() {
    if (this.#remaining === 0) {
      const line = this.#line();
      if (line === null) return null;
      if (line[0] !== 42) return parseInline(line);
      this.#remaining = Math.max(0, parseSize(line, MAX_ARGUMENTS, 'multibulk'));
    }

    while (this.#remaining > 0) {
      if (this.#bulkSize === null) {
        const line = this.#line();
        if (line === null) return null;
        if (line[0] !== 36) throw new ProtocolError("expected '$' before argument");
        this.#bulkSize = parseSize(line, MAX_BULK, 'bulk');
        if (this.#bulkSize < 0) throw new ProtocolError('invalid bulk length');
      }

      const end = this.#start + this.#bulkSize;
      if (this.#end < end + 2) return null;
      if (this.#buffer[end] !== 13 || this.#buffer[end + 1] !== 10) {
        throw new ProtocolError('invalid bulk terminator');
      }
      this.#arguments.push(Buffer.from(this.#buffer.subarray(this.#start, end)));
      this.#start = end + 2;
      this.#bulkSize = null;
      this.#remaining -= 1;
    }

    const command = this.#arguments;
    this.#arguments = [];
    return command;
  }
}

function parseInline(line) {
  const tokens = line.toString('latin1').split(/[ \t]+/).filter(Boolean);
  return tokens.map(token => Buffer.from(token, 'latin1'));
}
