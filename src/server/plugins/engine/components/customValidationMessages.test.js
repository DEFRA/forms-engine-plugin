import { ComponentType, isFormType } from '@defra/forms-model'

import { ComponentCollection } from '~/src/server/plugins/engine/components/ComponentCollection.js'
import {
  CUSTOM_VALIDATION_MESSAGES_NOT_SUPPORTED,
  CUSTOM_VALIDATION_MESSAGES_SUPPORTED
} from '~/src/server/plugins/engine/components/customValidationMessageSupport.js'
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

describe('Component-level validation message override (customValidationMessages)', () => {
  /** @type {FormModel} */
  let model
  /** @type {ReturnType<FormModel['createTranslator']>} */
  let translator

  beforeEach(() => {
    model = buildModel()
    translator = model.createTranslator()
  })

  // Fails when a new form ComponentType is not in one of the two lists.
  it('accounts for every form ComponentType', () => {
    const accountedFor = [
      ...CUSTOM_VALIDATION_MESSAGES_SUPPORTED,
      ...CUSTOM_VALIDATION_MESSAGES_NOT_SUPPORTED
    ]

    expect(new Set(accountedFor).size).toBe(accountedFor.length)
    expect([...accountedFor].sort()).toEqual(
      Object.values(ComponentType).filter(isFormType).sort()
    )
  })

  describe('Supported', () => {
    describe.each(CUSTOM_VALIDATION_MESSAGES_SUPPORTED)('%s', (type) => {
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
    it.each(CUSTOM_VALIDATION_MESSAGES_NOT_SUPPORTED)('%s', (type) => {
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
 * @import { FormModel } from '~/src/server/plugins/engine/models/FormModel.js'
 */
