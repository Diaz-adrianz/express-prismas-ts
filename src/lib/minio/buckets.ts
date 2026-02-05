const Buckets = {
  DRIVE: 'drive',
  PUBLIC: 'public',
};

const BucketPolicies: Record<
  keyof typeof Buckets,
  Record<string, unknown> | undefined
> = {
  DRIVE: undefined,
  PUBLIC: {
    Version: '2012-10-17',
    Statement: [
      {
        Effect: 'Allow',
        Principal: '*',
        Action: ['s3:GetObject'],
        Resource: [`arn:aws:s3:::public/*`],
      },
    ],
  },
};

export { Buckets, BucketPolicies };
