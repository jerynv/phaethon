/// <reference lib="dom" />
import { contextBridge, ipcRenderer, webFrame, type IpcRendererEvent } from "electron";
import { CHANNEL } from "../shared/channel.ts";

/**
 * The renderer's whole view of the desktop shell: a way to get a MessagePort
 * to the core, the platform name for title-bar layout, and whether this is a
 * dev build (the title bar says so), and the window's zoom (Settings ›
 * Appearance › Text size; main keeps it). No Node, no filesystem, no
 * credentials.
 *
 * A MessagePort can't cross the context bridge, so it is handed to the page
 * with window.postMessage (same window, own origin only).
 */
ipcRenderer.on("phaethon:port", (event) => {
  window.postMessage({ phaethon: "core-port" }, window.location.origin, event.ports);
});

contextBridge.exposeInMainWorld("phaethonDesktop", {
  connect: (): void => ipcRenderer.send("phaethon:connect"),
  platform: process.platform,
  channel: CHANNEL,
  recording: (active: boolean) => ipcRenderer.send("phaethon:recording", active),
  zoom: {
    factor: (): number => webFrame.getZoomFactor(),
    set: (factor: number): void => ipcRenderer.send("phaethon:zoom-set", factor),
    /** Calls `listener` with each new zoom (⌘− / ⌘+ / ⌘0, or Settings); returns a function that stops it. */
    subscribe: (listener: (factor: number) => void): (() => void) => {
      const forward = (_event: IpcRendererEvent, factor: unknown) => {
        if (typeof factor === "number") listener(factor);
      };
      ipcRenderer.on("phaethon:zoom", forward);
      return () => ipcRenderer.off("phaethon:zoom", forward);
    },
  },
});
