/**
 * @type {{
 *   readonly Continue: 'continue'
 *   readonly Validate: 'validate'
 *   readonly Delete: 'delete'
 *   readonly AddAnother: 'add-another'
 *   readonly Send: 'send'
 *   readonly SaveAndExit: 'save-and-exit'
 *   readonly External: 'external'
 * }}
 */
export const FormAction = {
  Continue: 'continue',
  Validate: 'validate',
  Delete: 'delete',
  AddAnother: 'add-another',
  Send: 'send',
  SaveAndExit: 'save-and-exit',
  External: 'external'
}

// The status enum from forms-model rather than a copy, so that a status from
// either package can be passed to the other
export { FormStatus } from '@defra/forms-model'

/**
 * @type {{
 *   readonly PostcodeLookup: 'postcode-lookup'
 *   readonly AnotherExternalAction: 'another-external-action'
 * }}
 */
export const ExternalActions = {
  PostcodeLookup: 'postcode-lookup',
  AnotherExternalAction: 'another-external-action'
}

/* eslint-disable jsdoc/valid-types -- the JSDoc type parser rejects indexed access on `typeof`; tsc reads it */
/**
 * @typedef {(typeof FormAction)[keyof typeof FormAction]} FormAction
 */

/**
 * @typedef {(typeof ExternalActions)[keyof typeof ExternalActions]} ExternalActions
 */
/* eslint-enable jsdoc/valid-types */

/**
 * @typedef {object} FormQueryFields
 * @property {string} [force] - Allow preview URL direct access without relevant page checks
 * @property {string} [returnUrl] - Redirect location after 'continue' form action
 */

/**
 * @typedef {Partial<Record<string, string>> & FormQueryFields} FormQuery
 */

/**
 * @typedef {Partial<Record<string, string>> & {
 *   path: string
 *   slug: string
 *   state?: FormStatus
 * }} FormParams
 */

/**
 * @typedef {Omit<ReqRefDefaults, 'Params' | 'Payload' | 'Query'> & {
 *   Params: FormParams
 *   Payload: object | undefined
 *   Query: FormQuery
 * }} FormRequestRefs
 */

/**
 * @typedef {Omit<FormRequestRefs, 'Payload'> & { Payload: FormPayload }} FormRequestPayloadRefs
 */

/**
 * @typedef {Request<FormRequestRefs>} FormRequest
 */

/**
 * @typedef {Request<FormRequestPayloadRefs>} FormRequestPayload
 */

/**
 * @typedef {Pick<ResponseToolkit, 'redirect' | 'view' | 'continue'>} FormResponseToolkit
 */

/**
 * @import { FormStatus } from '@defra/forms-model'
 * @import { ReqRefDefaults, Request, ResponseToolkit } from '@hapi/hapi'
 * @import { FormPayload } from '~/src/server/plugins/engine/types.js'
 */
