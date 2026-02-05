import * as y from 'yup';

export const ItemType = {
  ITEM: 'file',
  FOLDER: 'folder',
} as const;

export type ItemType = (typeof ItemType)[keyof typeof ItemType];

// create one
export const createItemSchema = y.object({
  parentId: y.string().uuid().optional(),
  name: y.string().max(50).required(),
  type: y.string().oneOf(Object.values(ItemType)).required(),
});

export type CreateItem = y.InferType<typeof createItemSchema> & {
  ownerId: string;
  file?: Express.Multer.File;
};

// update one
export const updateItemSchema = y.object({
  parentId: y.string().uuid().optional(),
  name: y.string().max(50).optional(),
});

export type UpdateItem = y.InferType<typeof updateItemSchema>;
