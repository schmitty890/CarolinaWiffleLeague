// Tiny singleton holding the live socket.io Server instance. Routes import
// getIo() to emit events without circular-importing server.js.

let io = null;

export function setIo(instance) {
  io = instance;
}

export function getIo() {
  return io;
}
