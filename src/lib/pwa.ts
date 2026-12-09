/**
 * Roda no <head>, antes do React:
 * - liga o manifesto do app (PWA) só no celular (Android, iPhone e iPad), para
 *   que o navegador do computador não ofereça instalar o site; no computador o
 *   botão "Instalar o app" baixa o instalador (.exe, .dmg, .deb);
 * - guarda o evento de instalação do Android (Chrome), que pode disparar antes
 *   de o React carregar. Lido por src/components/pwa/install-app.tsx.
 */
export const INSTALL_SCRIPT = `(function(){var u=navigator.userAgent;if(/Android|iPhone|iPad|iPod/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1)){var l=document.createElement("link");l.rel="manifest";l.href="/manifest.webmanifest";document.head.appendChild(l)}window.__installPrompt=null;addEventListener("beforeinstallprompt",function(e){window.__installPrompt=e;dispatchEvent(new Event("installprompt-change"))});addEventListener("appinstalled",function(){window.__installPrompt=null;window.__appInstalled=true;dispatchEvent(new Event("installprompt-change"))})})()`;
