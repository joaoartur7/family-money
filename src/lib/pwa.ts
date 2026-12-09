/**
 * Guarda o evento de instalação do app (Chrome e Edge) assim que a página
 * carrega, antes do React. Lido por src/components/pwa/install-app.tsx.
 */
export const INSTALL_SCRIPT = `window.__installPrompt=null;addEventListener("beforeinstallprompt",function(e){window.__installPrompt=e;dispatchEvent(new Event("installprompt-change"))});addEventListener("appinstalled",function(){window.__installPrompt=null;window.__appInstalled=true;dispatchEvent(new Event("installprompt-change"))})`;
