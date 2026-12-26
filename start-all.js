
const { spawn } = require("child_process");

const start = spawn("npm", ["start"], {
  shell: true,
  stdio: "inherit"
});

setTimeout(() => {
  const urls = [
    "http://localhost:3001",
    "http://localhost:3002",
    "http://localhost:3003",
    "http://localhost:3004",
    "http://localhost:3005"
  ];

  spawn("cmd", ["/c", "start", "chrome", ...urls], {
    detached: true,
    stdio: "ignore"
  }).unref();
}, 10000);
