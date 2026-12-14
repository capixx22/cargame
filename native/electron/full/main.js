const { app, BrowserWindow, Menu, powerSaveBlocker } = require("electron");
const path = require("path");

let win = null;
let blocker = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 640,
    minHeight: 400,
    backgroundColor: "#0b090d",
    autoHideMenuBar: true,
    title: "Elsewhere",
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
  if (!blocker || !powerSaveBlocker.isStarted(blocker)) {
    blocker = powerSaveBlocker.start("prevent-display-sleep");
  }
}

app.whenReady().then(createWindow);
app.on("window-all-closed", () => app.quit());
app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
