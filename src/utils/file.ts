import sharp from 'sharp';
import { FileMimeType } from '../middlewares/upload.middleware.js';

export const generateThumbnail = async (
  input: Buffer,
  mimeType: string,
  opts?: {
    width?: number;
    height?: number;
    quality?: number;
    lossless?: boolean;
  }
): Promise<Buffer | undefined> => {
  const width = opts?.width ?? 320,
    height = opts?.height ?? 320,
    quality = opts?.quality ?? 80,
    lossless = opts?.lossless ?? false;

  if (
    (
      ['image/jpeg', 'image/jpg', 'image/png'] as FileMimeType[] as string[]
    ).includes(mimeType)
  ) {
    const img = sharp(input, { failOn: 'none' }).rotate();
    const meta = await img.metadata();

    if ((meta.width ?? 0) <= width && (meta.height ?? 0) <= height)
      return input;

    return img
      .resize(width, height, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality, lossless, effort: 4, smartSubsample: true })
      .toBuffer();
  }
};
