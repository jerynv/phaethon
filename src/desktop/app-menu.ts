import { Menu, type BaseWindow, type MenuItemConstructorOptions } from "electron";

/**
 * The application menu: Electron's default (less its Help links to Electron's
 * site), except that View's zoom items call `zoom`, so the zoom is saved and
 * the title bar follows it (src/desktop/zoom.ts).
 */
export function setAppMenu(zoom: (direction: -1 | 0 | 1, window: BaseWindow | undefined) => void): void {
  const view: MenuItemConstructorOptions[] = [
    { role: "reload" },
    { role: "forceReload" },
    { role: "toggleDevTools" },
    { type: "separator" },
    { id: "zoom-reset", label: "Actual Size", accelerator: "CommandOrControl+0", click: (_item, window) => zoom(0, window) },
    { id: "zoom-in", label: "Zoom In", accelerator: "CommandOrControl+Plus", click: (_item, window) => zoom(1, window) },
    // ⌘= without Shift zooms in too, as in a browser.
    { label: "Zoom In", accelerator: "CommandOrControl+=", visible: false, acceleratorWorksWhenHidden: true, click: (_item, window) => zoom(1, window) },
    { id: "zoom-out", label: "Zoom Out", accelerator: "CommandOrControl+-", click: (_item, window) => zoom(-1, window) },
    { type: "separator" },
    { role: "togglefullscreen" },
  ];
  const template: MenuItemConstructorOptions[] = [
    ...(process.platform === "darwin" ? [{ role: "appMenu" } as const] : []),
    { role: "fileMenu" },
    { role: "editMenu" },
    { label: "View", submenu: view },
    { role: "windowMenu" },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
