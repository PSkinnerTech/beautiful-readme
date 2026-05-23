declare module "gif-encoder" {
  import { Readable } from "node:stream";

  export default class GIFEncoder extends Readable {
    constructor(
      width: number,
      height: number,
      options?: { highWaterMark?: number }
    );

    setDelay(milliseconds: number): void;
    setDispose(disposalCode: number): void;
    setQuality(quality: number): void;
    setRepeat(repeat: number): void;
    writeHeader(): void;
    addFrame(imageData: ArrayLike<number>): void;
    finish(): void;
  }
}
