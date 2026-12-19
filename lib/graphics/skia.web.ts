import { useEffect, useState } from 'react';
import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';

// CanvasKit (Skia compiled to wasm) must be loaded before any <Canvas> renders.
// build:web copies canvaskit.wasm to the site root.
let loading: Promise<void> | null = null;

function loadSkia(): Promise<void> {
  loading ??= LoadSkiaWeb({ locateFile: (file: string) => `/${file}` });
  return loading;
}

export function useSkiaReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    void loadSkia().then(() => {
      if (alive) setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);
  return ready;
}
