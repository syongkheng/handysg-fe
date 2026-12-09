/** One Server-Sent Event as the stream spells it out. */
export interface SseMessage {
  event: string;
  data: string;
  id?: string;
}

/**
 * Reads a Server-Sent Events stream, fed text in pieces that can be cut anywhere (even in the
 * middle of a line or between a CR and its LF). `retry` and comment lines are read and ignored:
 * the app decides its own reconnect timing. An event with no data lines is dropped, as the spec says.
 */
export function createSseParser(onMessage: (message: SseMessage) => void) {
  let pending = "";
  let skipLf = false;
  let event = "";
  let data: string[] = [];
  let id: string | undefined;

  function line(text: string) {
    if (text === "") {
      if (data.length)
        onMessage({ event: event || "message", data: data.join("\n"), id });
      event = "";
      data = [];
      return;
    }
    if (text.startsWith(":")) return;
    const colon = text.indexOf(":");
    const field = colon === -1 ? text : text.slice(0, colon);
    let value = colon === -1 ? "" : text.slice(colon + 1);
    if (value.startsWith(" ")) value = value.slice(1);
    if (field === "event") event = value;
    else if (field === "data") data.push(value);
    else if (field === "id" && !value.includes("\0")) id = value;
  }

  return {
    push(chunk: string) {
      let text = chunk;
      if (skipLf && text.startsWith("\n")) text = text.slice(1);
      skipLf = false;
      text = pending + text;
      pending = "";
      let start = 0;
      for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (c !== "\n" && c !== "\r") continue;
        line(text.slice(start, i));
        if (c === "\r") {
          if (text[i + 1] === "\n") i++;
          else if (i + 1 === text.length) skipLf = true;
        }
        start = i + 1;
      }
      pending = text.slice(start);
    },
  };
}
