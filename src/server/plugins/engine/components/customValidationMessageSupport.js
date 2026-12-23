import { ComponentType } from '@defra/forms-model'

/**
 * The form component types that use `options.customValidationMessage` and
 * `options.customValidationMessages`. The contract tests check these lists
 * against the engine, and the docs generator shows each option only on the
 * component types that use it.
 */

/**
 * Component types that use options.customValidationMessage
 * @type {FormComponentsDef['type'][]}
 */
export const CUSTOM_VALIDATION_MESSAGE_SUPPORTED = [
  ComponentType.TextField,
  ComponentType.EmailAddressField,
  ComponentType.MultilineTextField,
  ComponentType.TelephoneNumberField,
  ComponentType.NumberField,
  ComponentType.OsGridRefField,
  ComponentType.NationalGridFieldNumberField,
  ComponentType.YesNoField,
  ComponentType.DatePartsField,
  ComponentType.MonthYearField
]

/**
 * Component types that ignore options.customValidationMessage
 * @type {FormComponentsDef['type'][]}
 */
export const CUSTOM_VALIDATION_MESSAGE_NOT_SUPPORTED = [
  ComponentType.CheckboxesField,
  ComponentType.EastingNorthingField,
  ComponentType.LatLongField,
  ComponentType.UkAddressField,
  ComponentType.FileUploadField,
  ComponentType.DeclarationField,
  ComponentType.HiddenField,
  ComponentType.GeospatialField,
  ComponentType.PaymentField,
  ComponentType.RadiosField,
  ComponentType.SelectField,
  ComponentType.AutocompleteField,
  ComponentType.TrackingField
]

/**
 * Component types that use options.customValidationMessages
 * @type {FormComponentsDef['type'][]}
 */
export const CUSTOM_VALIDATION_MESSAGES_SUPPORTED = [
  ComponentType.TextField,
  ComponentType.EmailAddressField,
  ComponentType.MultilineTextField,
  ComponentType.TelephoneNumberField,
  ComponentType.NumberField,
  ComponentType.OsGridRefField,
  ComponentType.NationalGridFieldNumberField,
  ComponentType.YesNoField,
  ComponentType.DatePartsField,
  ComponentType.MonthYearField,
  ComponentType.RadiosField,
  ComponentType.SelectField,
  ComponentType.AutocompleteField
]

/**
 * Component types that ignore options.customValidationMessages.
 * CheckboxesField reads it but then throws away that schema.
 * @type {FormComponentsDef['type'][]}
 */
export const CUSTOM_VALIDATION_MESSAGES_NOT_SUPPORTED = [
  ComponentType.CheckboxesField,
  ComponentType.EastingNorthingField,
  ComponentType.LatLongField,
  ComponentType.UkAddressField,
  ComponentType.FileUploadField,
  ComponentType.DeclarationField,
  ComponentType.HiddenField,
  ComponentType.GeospatialField,
  ComponentType.PaymentField,
  ComponentType.TrackingField
]

/**
 * @import { FormComponentsDef } from '@defra/forms-model'
 */
