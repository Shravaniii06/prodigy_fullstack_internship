
const { spawn } = require("child_process");
const fs = require("fs");

const urls = [
  "http://localhost:3001",
  "http://localhost:3002",
  "http://localhost:3003",
  "http://localhost:3004",
  "http://localhost:3005"
];

const chromePaths = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  process.env.LOCALAPPDATA + "\\Google\\Chrome\\Application\\chrome.exe"
];

setTimeout(() => {
  const chrome = chromePaths.find(path => fs.existsSync(path));

  if (chrome) {
    spawn(chrome, urls, {
      detached: true,
      stdio: "ignore"
    }).unref();
  } else {
    console.log("Chrome not found. Please check Chrome installation.");
  }
}, 10000);
