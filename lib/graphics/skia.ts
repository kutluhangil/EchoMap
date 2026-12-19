/** Native Skia ships inside the app binary, so it is ready from the start. */
export function useSkiaReady(): boolean {
  return true;
}
