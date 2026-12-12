const { app, BrowserWindow, Menu } = require("electron");
const path = require("path");

// This edition targets low-memory machines (2 GB), so cap the JS heap and
// keep compositing simple.
app.commandLine.appendSwitch("js-flags", "--max-old-space-size=192");
app.disableHardwareAcceleration && process.env.ELSEWHERE_SOFTWARE_GPU === "1" && app.disableHardwareAcceleration();

let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1024,
    height: 640,
    minWidth: 480,
    minHeight: 320,
    backgroundColor: "#0b090d",
    autoHideMenuBar: true,
    title: "Elsewhere Classic",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, "index.html"));
  win.webContents.on("before-input-event", (event, input) => {
    if (input.key === "F11") {
      win.setFullScreen(!win.isFullScreen());
      event.preventDefault();
    }
  });
  win.on("closed", () => {
    win = null;
  });
}

app.whenReady().then(createWindow);
app.on("window-all-closed", () => app.quit());
