function connectCdp(webSocketDebuggerUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(webSocketDebuggerUrl);
    const pending = new Map();
    let nextId = 1;
    const timer = setTimeout(() => {
      reject(new Error("CDP WebSocket connection timed out."));
      try {
        ws.close();
      } catch {}
    }, 10000);

    ws.addEventListener("open", () => {
      clearTimeout(timer);
      resolve({
        send(method, params = {}, timeoutMs = 30000) {
          const id = nextId++;
          return new Promise((res, rej) => {
            const timeout = setTimeout(() => {
              pending.delete(id);
              rej(new Error(`CDP command timed out: ${method}`));
            }, timeoutMs);
            pending.set(id, { res, rej, timeout });
            ws.send(JSON.stringify({ id, method, params }));
          });
        },
        close() {
          ws.close();
        },
        onEvent(handler) {
          eventHandlers.add(handler);
          return () => eventHandlers.delete(handler);
        }
      });
    });

    const eventHandlers = new Set();
    ws.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (!message.id && message.method) {
        for (const handler of eventHandlers) handler(message);
      }
      if (!message.id || !pending.has(message.id)) return;
      const item = pending.get(message.id);
      pending.delete(message.id);
      clearTimeout(item.timeout);
      if (message.error) item.rej(new Error(message.error.message || "CDP command failed."));
      else item.res(message.result);
    });

    ws.addEventListener("error", () => {
      clearTimeout(timer);
      reject(new Error("CDP WebSocket error."));
    });
  });
}

async function cdpEvaluate(webSocketDebuggerUrl, expression, timeoutMs = 30000) {
  const client = await connectCdp(webSocketDebuggerUrl);
  try {
    const result = await client.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true
    }, timeoutMs);
    return result?.result?.value;
  } finally {
    client.close();
  }
}

module.exports = {
  cdpEvaluate,
  connectCdp
};
