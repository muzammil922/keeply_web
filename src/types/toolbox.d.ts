declare module "heic2any" {
  export default function heic2any(options: { blob: Blob; toType?: string; quality?: number }): Promise<Blob | Blob[]>;
}

declare module "lamejs" {
  export class Mp3Encoder {
    constructor(channels: number, sampleRate: number, kbps: number);
    encodeBuffer(samples: Int16Array): Int8Array;
    flush(): Int8Array;
  }
  const lame: { Mp3Encoder: typeof Mp3Encoder };
  export default lame;
}

declare module "gifenc" {
  export function GIFEncoder(): {
    writeFrame: (index: Uint8Array, width: number, height: number, opts: { palette: number[][]; delay?: number }) => void;
    finish: () => void;
    bytes: () => Uint8Array;
  };
  export function quantize(data: Uint8ClampedArray | Uint8Array, maxColors: number): number[][];
  export function applyPalette(data: Uint8ClampedArray | Uint8Array, palette: number[][]): Uint8Array;
}

declare module "jsqr" {
  export default function jsQR(data: Uint8ClampedArray, width: number, height: number): { data: string } | null;
}
