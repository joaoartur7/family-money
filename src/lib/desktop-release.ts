/**
 * Instaladores do app de computador (pasta desktop/). O workflow
 * .github/workflows/desktop.yml gera os arquivos e publica no GitHub Releases
 * sempre com os mesmos nomes, então o link "latest" sempre baixa a versão nova.
 */
export const DESKTOP_REPO = "joaoartur7/family-money";

export const DESKTOP_DOWNLOADS = {
  windows: { file: "Prospera-System-Setup.exe" },
  "mac-arm": { file: "Prospera-System-arm64.dmg" },
  "mac-intel": { file: "Prospera-System-x64.dmg" },
  "linux-deb": { file: "Prospera-System-linux.deb" },
  "linux-appimage": { file: "Prospera-System-linux.AppImage" },
} as const;

export type DesktopPlatform = keyof typeof DESKTOP_DOWNLOADS;

export function isDesktopPlatform(value: string): value is DesktopPlatform {
  return Object.hasOwn(DESKTOP_DOWNLOADS, value);
}

export function desktopDownloadUrl(platform: DesktopPlatform) {
  return `https://github.com/${DESKTOP_REPO}/releases/latest/download/${DESKTOP_DOWNLOADS[platform].file}`;
}

export type DesktopRelease = {
  version: string;
  publishedAt: string;
  sizes: Partial<Record<DesktopPlatform, number>>;
};

/** Versão e tamanho dos arquivos da última publicação (atualizado a cada 15 minutos). */
export async function getDesktopRelease(): Promise<DesktopRelease | null> {
  try {
    const res = await fetch(`https://api.github.com/repos/${DESKTOP_REPO}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "prospera-system-site" },
      next: { revalidate: 900 },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { tag_name?: string; published_at?: string; assets?: { name: string; size: number }[] };
    const sizes: DesktopRelease["sizes"] = {};
    for (const platform of Object.keys(DESKTOP_DOWNLOADS) as DesktopPlatform[]) {
      const asset = data.assets?.find((a) => a.name === DESKTOP_DOWNLOADS[platform].file);
      if (asset) sizes[platform] = asset.size;
    }
    if (Object.keys(sizes).length === 0) return null;
    return { version: String(data.tag_name ?? "").replace(/^desktop-v/, ""), publishedAt: data.published_at ?? "", sizes };
  } catch {
    return null;
  }
}
