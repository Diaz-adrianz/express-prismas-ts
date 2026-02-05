import * as y from 'yup';

export const AccessRole = {
  OWNER: 'owner',
  EDITOR: 'editor',
  VIEWER: 'viewer',
} as const;

export type AccessRole = (typeof AccessRole)[keyof typeof AccessRole];

// create one
export const createAccessSchema = y.object({
  itemId: y.string().uuid().required(),
  userId: y.string().uuid().required(),
  role: y.string().oneOf(Object.values(AccessRole)).required(),
});

export type CreateAccess = y.InferType<typeof createAccessSchema>;

// update one
export const updateAccessSchema = y.object({
  role: y.string().oneOf(Object.values(AccessRole)).required(),
});

export type UpdateAccess = y.InferType<typeof updateAccessSchema>;
