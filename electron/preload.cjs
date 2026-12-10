// Puente mínimo entre la página y el proceso principal.
// - guardarPdf: guarda como PDF lo que se está viendo (C-2); Windows pregunta dónde.
// - leer/guardarFormularios: lo escrito a mano en los formularios mensuales (nunca datos de pacientes).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('escritorio', {
  guardarPdf: (nombre) => ipcRenderer.invoke('guardar-pdf', String(nombre)),
  leerFormularios: () => ipcRenderer.invoke('leer-formularios'),
  guardarFormularios: (texto) => ipcRenderer.invoke('guardar-formularios', String(texto)),
});
