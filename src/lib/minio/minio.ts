import { Client, ItemBucketMetadata, RemoveOptions } from 'minio';
import { env } from '../../config/env.js';
import { Readable } from 'node:stream';
import { BucketPolicies, Buckets } from './buckets.js';

class Minio extends Client {
  async putObject(
    bucket: keyof typeof Buckets,
    key: string,
    stream: Readable | Buffer | string,
    size?: number,
    metaData?: ItemBucketMetadata
  ) {
    const bucketName = Buckets[bucket];
    const bucketExist = await this.bucketExists(bucketName);
    if (!bucketExist) {
      await this.makeBucket(bucketName);

      const policy = BucketPolicies[bucket];
      if (policy)
        await this.setBucketPolicy(bucketName, JSON.stringify(policy));
    }
    return super.putObject(bucketName, key, stream, size, metaData);
  }

  removeObject(
    bucket: keyof typeof Buckets,
    key: string,
    opts?: RemoveOptions
  ): Promise<void> {
    const bucketName = Buckets[bucket];
    return super.removeObject(bucketName, key, opts);
  }

  presignedGetObject(
    bucket: keyof typeof Buckets,
    key: string,
    expires?: number
  ): Promise<string> {
    const bucketName = Buckets[bucket];
    return super.presignedGetObject(bucketName, key, expires);
  }

  getObject(
    bucket: keyof typeof Buckets,
    key: string,
    ...params: Parameters<Client['getObject']> extends [any, any, ...infer R]
      ? R
      : never
  ): Promise<Readable> {
    const bucketName = Buckets[bucket];
    return super.getObject(bucketName, key, ...params);
  }
}

const minio = new Minio({
  endPoint: env.MINIO_HOST,
  port: env.MINIO_PORT,
  useSSL: env.MINIO_SSL,
  accessKey: env.MINIO_ACCESS_KEY,
  secretKey: env.MINIO_SECRET_KEY,
});

export { minio, Minio };
