const CR = 13;
const LF = 10;
const CRLF = Buffer.from("\r\n");
const MAX_ARRAY_LENGTH = 1_048_576;
const MAX_BULK_LENGTH = 512 * 1024 * 1024;

export class ProtocolError extends Error {}

// A frame may end anywhere in a TCP chunk, including between the trailing CR and LF.
export class RequestParser {
  #state = "array";
  #line = [];
  #args = [];
  #count = 0;
  #remaining = 0;
  #parts = [];
  #trailer = 0;

  push(chunk, onCommand) {
    let offset = 0;
    while (offset < chunk.length) {
      if (this.#state === "payload") {
        const end = Math.min(offset + this.#remaining, chunk.length);
        this.#parts.push(chunk.subarray(offset, end));
        this.#remaining -= end - offset;
        offset = end;
        if (this.#remaining === 0) this.#state = "trailer";
        continue;
      }

      const byte = chunk[offset++];
      if (this.#state === "trailer") {
        if (byte !== (this.#trailer === 0 ? CR : LF)) {
          throw new ProtocolError("invalid bulk string terminator");
        }
        if (++this.#trailer === 2) {
          this.#finishArgument(onCommand);
        }
      } else {
        this.#readHeader(byte);
      }
    }
  }

  #readHeader(byte) {
    if (byte !== LF) {
      this.#line.push(byte);
      if (this.#line.length > 64) throw new ProtocolError("length header is too long");
      return;
    }

    if (this.#line.pop() !== CR) throw new ProtocolError("expected CRLF");
    const header = Buffer.from(this.#line).toString("latin1");
    this.#line = [];
    if (this.#state === "array") {
      this.#count = readLength(header, "*", MAX_ARRAY_LENGTH);
      if (this.#count > 0) this.#state = "length";
    } else {
      this.#remaining = readLength(header, "$", MAX_BULK_LENGTH);
      this.#state = this.#remaining === 0 ? "trailer" : "payload";
    }
  }

  #finishArgument(onCommand) {
    this.#args.push(Buffer.concat(this.#parts));
    this.#parts = [];
    this.#trailer = 0;
    if (this.#args.length < this.#count) {
      this.#state = "length";
      return;
    }

    const args = this.#args;
    this.#args = [];
    this.#state = "array";
    onCommand(args);
  }
}

function readLength(header, prefix, max) {
  const digits = header.slice(1);
  const length = Number(digits);
  if (
    header[0] !== prefix ||
    !/^(0|[1-9][0-9]*)(?![\s\S])/.test(digits) ||
    length > max
  ) {
    throw new ProtocolError(prefix === "*" ? "invalid multibulk length" : "invalid bulk length");
  }
  return length;
}

export const simple = value => ({ prefix: "+", value });
export const error = value => ({ prefix: "-", value });
export const nullArray = Object.freeze({ prefix: "*", value: -1 });

export function encode(reply) {
  const parts = [];
  append(reply, parts);
  return Buffer.concat(parts);
}

function append(reply, parts) {
  if (reply === null) {
    parts.push(Buffer.from("$-1\r\n"));
  } else if (Buffer.isBuffer(reply)) {
    parts.push(Buffer.from(`$${reply.length}\r\n`), reply, CRLF);
  } else if (Array.isArray(reply)) {
    parts.push(Buffer.from(`*${reply.length}\r\n`));
    for (const value of reply) append(value, parts);
  } else if (typeof reply === "number" || typeof reply === "bigint") {
    parts.push(Buffer.from(`:${reply}\r\n`));
  } else {
    parts.push(Buffer.from(`${reply.prefix}${reply.value}\r\n`));
  }
}
