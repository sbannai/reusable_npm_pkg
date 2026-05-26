/**
 * AWS S3 utilities.
 *
 * Provides a thin, testable wrapper around the AWS SDK v3 S3 client.
 *
 * Usage:
 *   const { createS3Client } = require('@yourorg/backend-core');
 *
 *   const s3 = createS3Client({
 *     region: 'us-east-1',
 *     bucket: 'my-app-uploads',
 *   });
 *
 *   await s3.upload({ key: 'avatars/user-1.png', body: buffer, contentType: 'image/png' });
 *   const url = await s3.getSignedUrl('avatars/user-1.png', { expiresIn: 3600 });
 *   const data = await s3.download('avatars/user-1.png');
 *   await s3.delete('avatars/user-1.png');
 *   const list = await s3.list('avatars/');
 */

const {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
  HeadObjectCommand,
} = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

/**
 * Create an S3 client wrapper.
 *
 * @param {Object} config
 * @param {string} config.region                          - AWS region
 * @param {string} config.bucket                          - Default bucket
 * @param {string} [config.accessKeyId]                   - falls back to env
 * @param {string} [config.secretAccessKey]               - falls back to env
 * @param {string} [config.endpoint]                      - For S3-compatible services (MinIO, etc.)
 * @returns {Object} client wrapper with upload/download/etc methods
 */
function createS3Client(config) {
  if (!config || !config.region || !config.bucket) {
    throw new Error('createS3Client requires { region, bucket }');
  }

  const clientConfig = { region: config.region };
  if (config.accessKeyId && config.secretAccessKey) {
    clientConfig.credentials = {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    };
  }
  if (config.endpoint) {
    clientConfig.endpoint = config.endpoint;
    clientConfig.forcePathStyle = true; // needed for MinIO / non-AWS endpoints
  }

  const client = new S3Client(clientConfig);
  const bucket = config.bucket;

  return {
    /** Raw client, in case you need a command we haven't wrapped. */
    raw: client,
    bucket,

    /**
     * Upload an object.
     * @param {Object} opts
     * @param {string} opts.key
     * @param {Buffer|Uint8Array|string|ReadableStream} opts.body
     * @param {string} [opts.contentType]
     * @param {Object} [opts.metadata]    - x-amz-meta-* headers
     * @param {string} [opts.bucket]      - override default bucket
     * @returns {Promise<{key: string, bucket: string, etag: string}>}
     */
    async upload({ key, body, contentType, metadata, bucket: bk }) {
      const cmd = new PutObjectCommand({
        Bucket: bk || bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        Metadata: metadata,
      });
      const res = await client.send(cmd);
      return { key, bucket: bk || bucket, etag: res.ETag };
    },

    /**
     * Download an object as a Buffer.
     * @returns {Promise<{body: Buffer, contentType: string, metadata: Object}>}
     */
    async download(key, options = {}) {
      const cmd = new GetObjectCommand({ Bucket: options.bucket || bucket, Key: key });
      const res = await client.send(cmd);
      const chunks = [];
      for await (const chunk of res.Body) chunks.push(chunk);
      return {
        body: Buffer.concat(chunks),
        contentType: res.ContentType,
        metadata: res.Metadata,
      };
    },

    /** Delete an object. */
    async delete(key, options = {}) {
      await client.send(
        new DeleteObjectCommand({ Bucket: options.bucket || bucket, Key: key })
      );
      return { key, deleted: true };
    },

    /**
     * List objects under a prefix.
     * @param {string} [prefix='']
     * @param {Object} [options]
     * @param {number} [options.maxKeys=1000]
     */
    async list(prefix = '', options = {}) {
      const cmd = new ListObjectsV2Command({
        Bucket: options.bucket || bucket,
        Prefix: prefix,
        MaxKeys: options.maxKeys || 1000,
      });
      const res = await client.send(cmd);
      return (res.Contents || []).map((obj) => ({
        key: obj.Key,
        size: obj.Size,
        lastModified: obj.LastModified,
        etag: obj.ETag,
      }));
    },

    /** Check whether an object exists. */
    async exists(key, options = {}) {
      try {
        await client.send(
          new HeadObjectCommand({ Bucket: options.bucket || bucket, Key: key })
        );
        return true;
      } catch (err) {
        if (err.$metadata?.httpStatusCode === 404 || err.name === 'NotFound') return false;
        throw err;
      }
    },

    /**
     * Generate a pre-signed URL for downloading an object.
     * @param {string} key
     * @param {Object} [options]
     * @param {number} [options.expiresIn=3600] - seconds
     */
    async getSignedUrl(key, options = {}) {
      const cmd = new GetObjectCommand({ Bucket: options.bucket || bucket, Key: key });
      return getSignedUrl(client, cmd, { expiresIn: options.expiresIn || 3600 });
    },

    /**
     * Generate a pre-signed URL for uploading directly from the browser.
     */
    async getSignedUploadUrl(key, options = {}) {
      const cmd = new PutObjectCommand({
        Bucket: options.bucket || bucket,
        Key: key,
        ContentType: options.contentType,
      });
      return getSignedUrl(client, cmd, { expiresIn: options.expiresIn || 3600 });
    },
  };
}

module.exports = { createS3Client };
