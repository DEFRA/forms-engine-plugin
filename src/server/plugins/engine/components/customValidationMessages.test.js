import { ComponentType, isFormType } from '@defra/forms-model'

import { ComponentCollection } from '~/src/server/plugins/engine/components/ComponentCollection.js'
import {
  buildComponent,
  buildModel,
  getInput
} from '~/test/helpers/validation-helpers.js'

/**
 * Checks `options.customValidationMessages` for every form component type,
 * with and without a translator. A real request always passes a translator.
 */

const CUSTOM = 'This is a custom validation message'
const OVERRIDE = { customValidationMessages: { 'any.required': CUSTOM } }

/**
 * Component types that use options.customValidationMessages
 */
/** @type {FormComponentsDef['type'][]} */
const SUPPORTED_COMPONENT_TYPES = [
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
 */
/** @type {FormComponentsDef['type'][]} */
const NOT_SUPPORTED_COMPONENT_TYPES = [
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

describe('Component-level validation message override (customValidationMessages)', () => {
  /** @type {FormModel} */
  let model
  /** @type {ReturnType<FormModel['createTranslator']>} */
  let translator

  beforeEach(() => {
    model = buildModel()
    translator = model.createTranslator()
  })

  // Fails when a new form ComponentType is not in one of the two lists above.
  it('accounts for every form ComponentType', () => {
    const accountedFor = [
      ...SUPPORTED_COMPONENT_TYPES,
      ...NOT_SUPPORTED_COMPONENT_TYPES
    ]

    expect(new Set(accountedFor).size).toBe(accountedFor.length)
    expect([...accountedFor].sort()).toEqual(
      Object.values(ComponentType).filter(isFormType).sort()
    )
  })

  describe('Supported', () => {
    describe.each(SUPPORTED_COMPONENT_TYPES)('%s', (type) => {
      it('honours the override', () => {
        const collection = new ComponentCollection(
          [buildComponent(type, OVERRIDE)],
          { model }
        )
        const result = collection.validate(getInput(type))

        // A composite field, for example a date field, gives one error for each part
        const texts = result.errors?.map(({ text }) => text)
        expect(new Set(texts)).toEqual(new Set([CUSTOM]))
      })

      it('honours the override at request time (with a translator)', () => {
        const collection = new ComponentCollection(
          [buildComponent(type, OVERRIDE)],
          { model }
        )
        const result = collection.validate(getInput(type), translator)

        // A composite field, for example a date field, gives one error for each part
        const texts = result.errors?.map(({ text }) => text)
        expect(new Set(texts)).toEqual(new Set([CUSTOM]))
      })
    })
  })

  /**
   * Setting the option has no effect, so the same input must give the same
   * errors with and without it.
   */
  describe('Not supported', () => {
    it.each(NOT_SUPPORTED_COMPONENT_TYPES)('%s', (type) => {
      const input = getInput(type)
      const baseline = new ComponentCollection([buildComponent(type)], {
        model
      }).validate(input)
      const overridden = new ComponentCollection(
        [buildComponent(type, OVERRIDE)],
        { model }
      ).validate(input)

      expect(baseline.errors?.length).toBeGreaterThan(0)
      expect(overridden.errors).toEqual(baseline.errors)
    })
  })
})

/**
 * @import { FormComponentsDef } from '@defra/forms-model'
 * @import { FormModel } from '~/src/server/plugins/engine/models/FormModel.js'
 */
