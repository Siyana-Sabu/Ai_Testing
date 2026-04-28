let wss = null;

function initLogger(webSocketServer) {
  wss = webSocketServer;

  // Override global console methods
  ['log', 'error', 'warn', 'info'].forEach(method => {
    const original = console[method];
    console[method] = function (...args) {
      const msg = args.map(a => {
        if (a instanceof Error) return a.stack || a.message;
        return typeof a === 'object' ? JSON.stringify(a) : String(a);
      }).join(' ');
      
      if (wss) {
        wss.clients.forEach(client => {
          if (client.readyState === 1) client.send(msg);
        });
      }
      original.apply(console, args);
    };
  });
}

function broadcast(event) {
  if (wss) {
    const data = JSON.stringify(event);
    wss.clients.forEach(client => {
      if (client.readyState === 1) client.send(data);
    });
  }
}

module.exports = { initLogger, broadcast };
