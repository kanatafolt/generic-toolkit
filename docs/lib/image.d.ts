export interface ImageOptions {
  format: "webp" | "jpg" | "png";
  maxEdge: number;
  quality: number;
  targetBytes: number;
}
export declare const defaults: Readonly<ImageOptions>;
export declare function optimizeImage(
  input: Blob,
  options?: Partial<ImageOptions>,
): Promise<{
  blob: Blob;
  name: string;
  width: number;
  height: number;
  quality: number | null;
  originalWidth: number;
  originalHeight: number;
  originalBytes: number;
}>;
