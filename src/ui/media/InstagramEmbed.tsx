import { useEffect } from 'react';

declare global {
  interface Window {
    instgrm?: { Embeds: { process: () => void } };
  }
}

let instagramScriptPromise: Promise<void> | null = null;

/** Loads Instagram's embed script exactly once globally, however many embeds end up needing it. */
function loadInstagramEmbedScript(): Promise<void> {
  if (instagramScriptPromise) return instagramScriptPromise;
  instagramScriptPromise = new Promise((resolve) => {
    if (window.instgrm) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://www.instagram.com/embed.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => resolve();
    document.body.appendChild(script);
  });
  return instagramScriptPromise;
}

/** One Instagram post or reel, embedded from its link. Give it a `key` that changes with the link so a new one is processed. */
export function InstagramEmbed({ url }: { url: string }) {
  useEffect(() => {
    let cancelled = false;
    loadInstagramEmbedScript().then(() => {
      // Instagram's embed.js only processes blockquotes present in the DOM at the moment it last ran, so a freshly mounted
      // embed stays blank until process() runs again.
      if (!cancelled) window.instgrm?.Embeds.process();
    });
    return () => {
      cancelled = true;
    };
  }, [url]);

  return (
    <div className="instagram-embed">
      <blockquote className="instagram-media" data-instgrm-permalink={url} data-instgrm-version="14" />
    </div>
  );
}
