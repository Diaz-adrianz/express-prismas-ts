import multer from 'multer';
import { capitalize } from '../utils/string.js';

export type FileMimeType =
  | 'application/pdf'
  | 'application/msword'
  | 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  | 'image/jpeg'
  | 'image/jpg'
  | 'image/png'
  | 'video/mp4'
  | 'video/webm';

const upload = ({
  types = '*',
  maxBytes,
  maxCount,
}: {
  types: FileMimeType[] | '*';
  maxBytes?: number;
  maxCount?: number;
}) => {
  const storage = multer.memoryStorage();

  return multer({
    storage,
    fileFilter: (req, file, cb) => {
      if (types === '*') {
        return cb(null, true);
      }

      const allowed = Array.isArray(types) ? types : [];
      const isAllowed = (allowed as string[]).includes(file.mimetype);

      if (isAllowed) {
        return cb(null, true);
      }

      const allowedExts = allowed.map((m) => m.split('/')[1] ?? m).join(', ');

      return cb(
        new multer.MulterError(
          'LIMIT_UNEXPECTED_FILE',
          `${capitalize(file.fieldname)} file must be ${allowedExts}.`
        )
      );
    },
    limits: { fileSize: maxBytes, files: maxCount },
  });
};

export { upload };
