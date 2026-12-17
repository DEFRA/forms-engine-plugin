/**
 * @type {{
 *   readonly PaymentExpired: 'PaymentExpired'
 *   readonly PaymentIncomplete: 'PaymentIncomplete'
 *   readonly PaymentAmountMismatch: 'PaymentAmountMismatch'
 * }}
 */
export const PaymentErrorTypes = {
  PaymentExpired: 'PaymentExpired',
  PaymentIncomplete: 'PaymentIncomplete',
  PaymentAmountMismatch: 'PaymentAmountMismatch'
}

/**
 * @param {FormComponent} component
 */
function getStateKeys(component) {
  const extraStateKeys = component.page?.getStateKeys(component) ?? []

  return [component.name].concat(extraStateKeys)
}

export class PaymentPreAuthError extends Error {
  /**
   * @readonly
   * @type {FormComponent}
   */
  component

  /**
   * @readonly
   * @type {string}
   */
  userMessage

  /**
   * Whether to reset the component state and redirect to the component's page.
   * - `true`: Reset state and redirect (e.g., payment expired - user must re-enter)
   * - `false`: Keep state and stay on current page with error (e.g., capture failed - user can retry)
   * @readonly
   * @type {boolean}
   */
  shouldResetState

  /**
   * When supplied, an "Important" notification banner will be shown based on the value.
   * @readonly
   * @type {PaymentErrorTypes | undefined}
   */
  errorType

  /**
   * @param {FormComponent} component
   * @param {string} userMessage
   * @param {boolean} shouldResetState
   * @param {PaymentErrorTypes} [errorType]
   */
  constructor(component, userMessage, shouldResetState, errorType) {
    super('Payment capture failed')
    this.name = 'PaymentPreAuthError'
    this.component = component
    this.userMessage = userMessage
    this.shouldResetState = shouldResetState
    this.errorType = errorType
  }

  getStateKeys() {
    return getStateKeys(this.component)
  }
}

/**
 * Thrown when form submission fails after payment has been captured.
 * User needs to retry or contact support for a refund.
 */
export class PaymentSubmissionError extends Error {
  /**
   * @readonly
   * @type {string}
   */
  referenceNumber

  /**
   * @readonly
   * @type {string | undefined}
   */
  helpLink

  /**
   * @param {string} referenceNumber
   * @param {string} [helpLink]
   */
  constructor(referenceNumber, helpLink) {
    super('Form submission failed after payment capture')
    this.name = 'PaymentSubmissionError'
    this.referenceNumber = referenceNumber
    this.helpLink = helpLink
  }

  /**
   * @param {number} stateAmount
   * @param {number | undefined} expectedAmount
   * @param {FormComponent} component
   * @param {(key: string) => string} [t]
   */
  static checkPaymentAmount(
    stateAmount,
    expectedAmount,
    component,
    t = component.model.createTranslator().t
  ) {
    if (stateAmount / 100 !== expectedAmount) {
      const message = t('components.paymentField.paymentAmountMismatch')
      throw new PaymentPreAuthError(
        component,
        message,
        true,
        PaymentErrorTypes.PaymentIncomplete
      )
    }
  }
}

/**
 * Thrown when a component has an invalid state. This is typically only required where state needs
 * to be checked against an external source upon submission of a form. For example: file upload
 * has internal state (file upload IDs) but also external state (files in S3). The internal state
 * is always validated by the engine, but the external state needs validating too.
 *
 * This should be used within a formComponent.onSubmit(...).
 */
export class InvalidComponentStateError extends Error {
  /**
   * @readonly
   * @type {FormComponent}
   */
  component

  /**
   * @readonly
   * @type {string}
   */
  userMessage

  /**
   * @param {FormComponent} component
   * @param {string} userMessage
   */
  constructor(component, userMessage) {
    const message = `Invalid component state for: ${component.name}`
    super(message)
    this.name = 'InvalidComponentStateError'
    this.component = component
    this.userMessage = userMessage
  }

  getStateKeys() {
    return getStateKeys(this.component)
  }
}

/* eslint-disable jsdoc/valid-types -- the JSDoc type parser rejects indexed access on `typeof`; tsc reads it */
/**
 * @typedef {(typeof PaymentErrorTypes)[keyof typeof PaymentErrorTypes]} PaymentErrorTypes
 */
/* eslint-enable jsdoc/valid-types */

/**
 * @import { FormComponent } from '~/src/server/plugins/engine/components/FormComponent.js'
 */
