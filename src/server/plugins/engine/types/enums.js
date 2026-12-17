/**
 * @type {{
 *   readonly initiated: 'initiated'
 *   readonly pending: 'pending'
 *   readonly ready: 'ready'
 * }}
 */
export const UploadStatus = {
  initiated: 'initiated',
  pending: 'pending',
  ready: 'ready'
}

/**
 * @type {{
 *   readonly complete: 'complete'
 *   readonly rejected: 'rejected'
 *   readonly pending: 'pending'
 * }}
 */
export const FileStatus = {
  complete: 'complete',
  rejected: 'rejected',
  pending: 'pending'
}

/**
 * A constant object rather than an enum, so that the version is a number
 * @type {{ readonly V1: 1 }}
 */
export const FormAdapterSubmissionSchemaVersion = {
  V1: 1
}

/* eslint-disable jsdoc/valid-types -- the JSDoc type parser rejects indexed access on `typeof`; tsc reads it */
/**
 * @typedef {(typeof UploadStatus)[keyof typeof UploadStatus]} UploadStatus
 */

/**
 * @typedef {(typeof FileStatus)[keyof typeof FileStatus]} FileStatus
 */
/* eslint-enable jsdoc/valid-types */
