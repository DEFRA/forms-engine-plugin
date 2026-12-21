import { ComponentType } from '@defra/forms-model'
import { addDays, format, startOfDay } from 'date-fns'

import { ComponentCollection } from '~/src/server/plugins/engine/components/ComponentCollection.js'
import { getAnswer } from '~/src/server/plugins/engine/components/helpers/components.js'
import { FormModel } from '~/src/server/plugins/engine/models/FormModel.js'
import { stubTranslator } from '~/src/server/plugins/engine/pageControllers/__stubs__/translator.js'
import definition from '~/test/form/definitions/blank.js'

const translator = new FormModel(definition, {
  basePath: '/'
}).createTranslator()

describe('DatePartsField', () => {
  /** @type {FormModel} */
  let model

  beforeEach(() => {
    model = new FormModel(definition, {
      basePath: 'test'
    })
  })

  describe('Defaults', () => {
    /** @type {DatePartsFieldComponent} */
    let def
    /** @type {ComponentCollection} */
    let collection
    /** @type {Field} */
    let field

    beforeEach(() => {
      def = /** @satisfies {DatePartsFieldComponent} */ ({
        title: 'Example date parts field',
        shortDescription: 'Example date parts',
        name: 'myComponent',
        type: ComponentType.DatePartsField,
        options: {}
      })

      collection = new ComponentCollection([def], { model })
      field = collection.fields[0]
    })

    describe('Schema', () => {
      it('uses collection titles as labels', () => {
        const { formSchema } = collection
        const { keys } = formSchema.describe()

        expect(keys).toHaveProperty(
          'myComponent__day',
          expect.objectContaining({
            flags: expect.objectContaining({
              label: 'components.dateField.day'
            })
          })
        )

        expect(keys).toHaveProperty(
          'myComponent__month',
          expect.objectContaining({
            flags: expect.objectContaining({
              label: 'components.dateField.month'
            })
          })
        )

        expect(keys).toHaveProperty(
          'myComponent__year',
          expect.objectContaining({
            flags: expect.objectContaining({
              label: 'components.dateField.year'
            })
          })
        )
      })

      it('uses collection names as keys', () => {
        const { formSchema } = collection
        const { keys } = formSchema.describe()

        expect(field.keys).toEqual([
          'myComponent',
          'myComponent__day',
          'myComponent__month',
          'myComponent__year'
        ])

        expect(field.collection?.keys).not.toHaveProperty('myComponent')

        for (const key of field.collection?.keys ?? []) {
          expect(keys).toHaveProperty(key)
        }
      })

      it('is required by default', () => {
        const { formSchema } = collection
        const { keys } = formSchema.describe()

        expect(keys).toHaveProperty(
          'myComponent__day',
          expect.objectContaining({
            flags: expect.objectContaining({ presence: 'required' })
          })
        )

        expect(keys).toHaveProperty(
          'myComponent__month',
          expect.objectContaining({
            flags: expect.objectContaining({ presence: 'required' })
          })
        )

        expect(keys).toHaveProperty(
          'myComponent__year',
          expect.objectContaining({
            flags: expect.objectContaining({ presence: 'required' })
          })
        )
      })

      it('is optional when configured', () => {
        const collectionOptional = new ComponentCollection(
          [
            {
              title: 'Example date parts field',
              name: 'myComponent',
              type: ComponentType.DatePartsField,
              options: { required: false }
            }
          ],
          { model }
        )

        const { formSchema } = collectionOptional
        const { keys } = formSchema.describe()

        expect(keys).toHaveProperty(
          'myComponent__day',
          expect.objectContaining({ allow: [''] })
        )

        expect(keys).toHaveProperty(
          'myComponent__month',
          expect.objectContaining({ allow: [''] })
        )

        expect(keys).toHaveProperty(
          'myComponent__year',
          expect.objectContaining({ allow: [''] })
        )

        // Empty optional payload (valid)
        const result1 = collectionOptional.validate(
          getFormData({
            day: '',
            month: '',
            year: ''
          })
        )

        // Partial optional payload (invalid)
        const result2 = collectionOptional.validate(
          getFormData({
            day: '31',
            month: '',
            year: ''
          })
        )

        expect(result1.errors).toBeUndefined()
        expect(result2.errors).toEqual([
          expect.objectContaining({
            text: 'Example date parts field must include a month'
          })
        ])
      })

      it('accepts valid values', () => {
        const result1 = collection.validate(
          getFormData({
            day: '31',
            month: '12',
            year: '2024'
          })
        )

        const result2 = collection.validate(
          getFormData({
            day: '1',
            month: '2',
            year: '2024'
          })
        )

        // Leap year in 2024
        const result3 = collection.validate(
          getFormData({
            day: '29',
            month: '2',
            year: '2024'
          })
        )

        expect(result1.errors).toBeUndefined()
        expect(result2.errors).toBeUndefined()
        expect(result3.errors).toBeUndefined()
      })

      it('applies the custom validator to state values', () => {
        const validState = getFormState({
          day: 29,
          month: 2,
          year: 2024
        })
        const invalidState = getFormState({
          day: 31,
          month: 4,
          year: 2024
        })

        expect(
          collection.stateSchema.validate(validState).error
        ).toBeUndefined()
        expect(
          collection.stateSchema.validate(invalidState).error
        ).toBeDefined()
      })

      it('adds errors for empty value when short description exists', () => {
        const result = collection.validate(
          getFormData({
            day: '',
            month: '',
            year: ''
          })
        )

        expect(result.errors).toEqual([
          expect.objectContaining({
            text: 'Example date parts must include a day'
          }),
          expect.objectContaining({
            text: 'Example date parts must include a month'
          }),
          expect.objectContaining({
            text: 'Example date parts must include a year'
          })
        ])
      })

      it('adds errors for invalid values', () => {
        const result1 = collection.validate(getFormData({ unknown: 'invalid' }))

        const result2 = collection.validate(
          getFormData({
            day: ['invalid'],
            month: ['invalid'],
            year: ['invalid']
          })
        )

        const result3 = collection.validate(
          getFormData({
            day: 'invalid',
            month: 'invalid',
            year: 'invalid'
          })
        )

        // Check a non-4-digit year shows as an error
        const state4 = getFormState({
          day: 1,
          month: 2,
          year: 20
        })
        const result4 = field.getContextValueFromState(state4)

        const state5 = getFormState({
          day: 1,
          month: 2,
          year: 2000
        })
        const result5 = field.getContextValueFromState(state5)

        expect(result1.errors).toBeTruthy()
        expect(result2.errors).toBeTruthy()
        expect(result3.errors).toBeTruthy()
        expect(result4).toBeNull()
        expect(result5).toBe('2000-02-01')
      })
    })

    describe('State', () => {
      const date = new Date('2024-12-31')

      it('returns text from state', () => {
        const state1 = getFormState(date)
        const state2 = getFormState({})

        const answer1 = getAnswer(field, state1, undefined, translator)
        const answer2 = getAnswer(field, state2, undefined, translator)

        expect(answer1).toBe('31 December 2024')
        expect(answer2).toBe('')
      })

      it('returns payload from state', () => {
        const state1 = getFormState(startOfDay(date))
        const state2 = getFormState({})

        const payload1 = field.getFormDataFromState(state1)
        const payload2 = field.getFormDataFromState(state2)

        expect(payload1).toEqual(getFormData(date))
        expect(payload2).toEqual(getFormData({}))
      })

      it('returns value from state', () => {
        const state1 = getFormState(startOfDay(date))
        const state2 = getFormState({})

        const value1 = field.getFormValueFromState(state1)
        const value2 = field.getFormValueFromState(state2)

        expect(value1).toEqual({
          day: 31,
          month: 12,
          year: 2024
        })

        expect(value2).toBeUndefined()
      })

      it('returns context for conditions and form submission', () => {
        const state1 = getFormState(startOfDay(date))
        const state2 = getFormState({})

        const value1 = field.getContextValueFromState(state1)
        const value2 = field.getContextValueFromState(state2)

        expect(value1).toBe('2024-12-31')
        expect(value2).toBeNull()
      })

      it('returns null context when date is invalid', () => {
        const state1 = getFormState({ day: 1, month: 0, year: 2025 })
        const state2 = getFormState({})
        const state3 = getFormState({ day: 1, month: 13, year: 2025 })
        const state4 = getFormState({ day: 32, month: 12, year: 2025 })

        const value1 = field.getContextValueFromState(state1)
        const value2 = field.getContextValueFromState(state2)
        const value3 = field.getContextValueFromState(state3)
        const value4 = field.getContextValueFromState(state4)

        expect(value1).toBeNull()
        expect(value2).toBeNull()
        expect(value3).toBeNull()
        expect(value4).toBeNull()
      })

      it('returns state from payload', () => {
        const payload1 = getFormData(date)
        const payload2 = getFormData({})

        const value1 = field.getStateFromValidForm(payload1)
        const value2 = field.getStateFromValidForm(payload2)

        expect(value1).toEqual(getFormState(date))
        expect(value2).toEqual(getFormState({}))
      })
    })

    describe('View model', () => {
      const date = new Date('2024-12-31')

      it('sets Nunjucks component defaults', () => {
        const payload = getFormData(date)
        const viewModel = field.getViewModel({
          payload,
          translator: stubTranslator
        })

        expect(viewModel).toEqual(
          expect.objectContaining({
            label: { text: def.title },
            name: 'myComponent',
            id: 'myComponent',
            value: undefined,
            items: [
              expect.objectContaining(
                getViewModel(date, 'day', {
                  label: { text: 'Day' },
                  classes: 'govuk-input--width-2',
                  value: 31
                })
              ),

              expect.objectContaining(
                getViewModel(date, 'month', {
                  label: { text: 'Month' },
                  classes: 'govuk-input--width-2',
                  value: 12
                })
              ),

              expect.objectContaining(
                getViewModel(date, 'year', {
                  label: { text: 'Year' },
                  classes: 'govuk-input--width-4',
                  value: 2024
                })
              )
            ]
          })
        )
      })

      it('sets Nunjucks component value when invalid', () => {
        const payload = getFormData({
          day: 'DD',
          month: 'MM',
          year: 'YYYY'
        })

        const viewModel = field.getViewModel({
          payload,
          translator: stubTranslator
        })

        expect(viewModel).toEqual(
          expect.objectContaining({
            items: [
              expect.objectContaining(
                getViewModel(date, 'day', { value: 'DD' })
              ),

              expect.objectContaining(
                getViewModel(date, 'month', { value: 'MM' })
              ),

              expect.objectContaining(
                getViewModel(date, 'year', { value: 'YYYY' })
              )
            ]
          })
        )
      })

      it('sets Nunjucks component fieldset', () => {
        const payload = getFormData(date)
        const viewModel = field.getViewModel({
          payload,
          translator: stubTranslator
        })

        expect(viewModel.fieldset).toEqual({
          legend: {
            text: def.title,
            classes: 'govuk-fieldset__legend--m'
          }
        })
      })
    })

    describe('AllPossibleErrors', () => {
      it('should return errors from instance method', () => {
        const errors = field.getAllPossibleErrors()
        expect(errors.baseErrors).not.toBeEmpty()
        expect(errors.advancedSettingsErrors).not.toBeEmpty()
      })

      /* eslint-disable jsdoc/valid-types -- the JSDoc type parser rejects a method signature in a type literal; tsc reads it */
      it('should return errors from static method', () => {
        const staticErrors =
          /** @type {typeof field.constructor & { getAllPossibleErrors(): ErrorMessageTemplateList }} */ (
            field.constructor
          ).getAllPossibleErrors()
        expect(staticErrors.baseErrors).not.toBeEmpty()
        expect(staticErrors.advancedSettingsErrors).not.toBeEmpty()
      })

      it('instance method should delegate to static method', () => {
        const staticResult =
          /** @type {typeof field.constructor & { getAllPossibleErrors(): ErrorMessageTemplateList }} */ (
            field.constructor
          ).getAllPossibleErrors()

        const instanceResult = field.getAllPossibleErrors()

        expect(instanceResult).toEqual(staticResult)
      })
      /* eslint-enable jsdoc/valid-types */
    })
  })

  describe('Validation', () => {
    const today = startOfDay(new Date())
    const date = new Date('2001-01-01')

    const OneDayInPast = addDays(today, -1)
    const TwoDaysInPast = addDays(today, -2)
    const OneDayInFuture = addDays(today, 1)
    const TwoDaysInFuture = addDays(today, 2)

    describe.each([
      {
        description: 'Trim empty spaces',
        component: /** @satisfies {DatePartsFieldComponent} */ ({
          title: 'Example date parts field',
          name: 'myComponent',
          type: ComponentType.DatePartsField,
          options: {}
        }),
        assertions: [
          {
            input: getFormData({
              day: ' 01',
              month: ' 01',
              year: ' 2001'
            }),
            output: {
              value: getFormData(date)
            }
          },
          {
            input: getFormData({
              day: '01 ',
              month: '01 ',
              year: '2001 '
            }),
            output: {
              value: getFormData(date)
            }
          },
          {
            input: getFormData({
              day: ' 01 \n\n',
              month: ' 01 \n\n',
              year: ' 2001 \n\n'
            }),
            output: {
              value: getFormData(date)
            }
          }
        ]
      },
      {
        description: 'Decimals',
        component: /** @satisfies {DatePartsFieldComponent} */ ({
          title: 'Example date parts field',
          name: 'myComponent',
          type: ComponentType.DatePartsField,
          options: {}
        }),
        assertions: [
          {
            input: getFormData({
              day: '1.1',
              month: '1.2',
              year: '2001.3'
            }),
            output: {
              value: getFormData({
                day: 1.1,
                month: 1.2,
                year: 2001.3
              }),
              errors: [
                expect.objectContaining({
                  text: 'Example date parts field must be a real date'
                }),
                expect.objectContaining({
                  text: 'Example date parts field must be a real date'
                }),
                expect.objectContaining({
                  text: 'Example date parts field must be a real date'
                })
              ]
            }
          }
        ]
      },
      {
        description: 'Values that are not numbers',
        component: /** @satisfies {DatePartsFieldComponent} */ ({
          title: 'Example date parts field',
          name: 'myComponent',
          type: ComponentType.DatePartsField,
          options: {}
        }),
        assertions: [
          {
            input: getFormData({ day: 'abc', month: '1', year: '2000' }),
            output: {
              value: getFormData({ day: 'abc', month: 1, year: 2000 }),
              errors: [
                expect.objectContaining({
                  text: 'Example date parts field must include a day'
                })
              ]
            }
          },
          {
            input: getFormData({
              day: '99999999999999999999',
              month: '1',
              year: '2000'
            }),
            output: {
              value: getFormData({
                day: 100000000000000000000,
                month: 1,
                year: 2000
              }),
              errors: [
                expect.objectContaining({
                  text: 'Example date parts field must be a real date'
                })
              ]
            }
          }
        ]
      },
      {
        description: 'Leap years',
        component: /** @satisfies {DatePartsFieldComponent} */ ({
          title: 'Example date parts field',
          name: 'myComponent',
          type: ComponentType.DatePartsField,
          options: {}
        }),
        assertions: [
          {
            // Leap year in 2024
            input: getFormData({
              day: '29',
              month: '2',
              year: '2024'
            }),
            output: {
              value: getFormData({
                day: 29,
                month: 2,
                year: 2024
              })
            }
          },
          {
            // Not a leap year in 2023
            input: getFormData({
              day: '29',
              month: '2',
              year: '2023'
            }),
            output: {
              value: getFormData({
                day: 29,
                month: 2,
                year: 2023
              }),
              errors: [
                expect.objectContaining({
                  text: 'Example date parts field must be a real date'
                })
              ]
            }
          }
        ]
      },
      {
        description: 'Out of range values',
        component: /** @satisfies {DatePartsFieldComponent} */ ({
          title: 'Example date parts field',
          name: 'myComponent',
          type: ComponentType.DatePartsField,
          options: {}
        }),
        assertions: [
          {
            input: getFormData({
              day: '32',
              month: '1',
              year: '2024'
            }),
            output: {
              value: getFormData({
                day: 32,
                month: 1,
                year: 2024
              }),
              errors: [
                expect.objectContaining({
                  text: 'Example date parts field must be a real date'
                })
              ]
            }
          },
          {
            input: getFormData({
              day: '1',
              month: '13',
              year: '2024'
            }),
            output: {
              value: getFormData({
                day: 1,
                month: 13,
                year: 2024
              }),
              errors: [
                expect.objectContaining({
                  text: 'Example date parts field must be a real date'
                })
              ]
            }
          },
          {
            input: getFormData({
              day: '1',
              month: '1',
              year: '999'
            }),
            output: {
              value: getFormData({
                day: 1,
                month: 1,
                year: 999
              }),
              errors: [
                expect.objectContaining({
                  text: 'Example date parts field must be a real date'
                })
              ]
            }
          }
        ]
      },
      {
        description: 'Impossible dates',
        component: /** @satisfies {DatePartsFieldComponent} */ ({
          title: 'Example date parts field',
          name: 'myComponent',
          type: ComponentType.DatePartsField,
          options: {}
        }),
        assertions: [
          {
            input: getFormData({
              day: '31',
              month: '4',
              year: '2024'
            }),
            output: {
              value: getFormData({
                day: 31,
                month: 4,
                year: 2024
              }),
              errors: [
                expect.objectContaining({
                  text: 'Example date parts field must be a real date'
                })
              ]
            }
          },
          {
            input: getFormData({
              day: '31',
              month: '6',
              year: '2024'
            }),
            output: {
              value: getFormData({
                day: 31,
                month: 6,
                year: 2024
              }),
              errors: [
                expect.objectContaining({
                  text: 'Example date parts field must be a real date'
                })
              ]
            }
          }
        ]
      },
      {
        description: 'Max days in the past option',
        component: /** @satisfies {DatePartsFieldComponent} */ ({
          title: 'Example date parts field',
          name: 'myComponent',
          type: ComponentType.DatePartsField,
          options: {
            maxDaysInPast: 1
          }
        }),
        assertions: [
          {
            input: getFormData(TwoDaysInPast),
            output: {
              value: getFormData(TwoDaysInPast),
              errors: [
                expect.objectContaining({
                  text: `Example date parts field must be the same as or after ${format(OneDayInPast, 'd MMMM yyyy')}`
                })
              ]
            }
          },
          {
            input: getFormData(today),
            output: { value: getFormData(today) }
          }
        ]
      },
      {
        description: 'Max days in the future option',
        component: /** @satisfies {DatePartsFieldComponent} */ ({
          title: 'Example date parts field',
          name: 'myComponent',
          type: ComponentType.DatePartsField,
          options: {
            maxDaysInFuture: 1
          }
        }),
        assertions: [
          {
            input: getFormData(TwoDaysInFuture),
            output: {
              value: getFormData(TwoDaysInFuture),
              errors: [
                expect.objectContaining({
                  text: `Example date parts field must be the same as or before ${format(OneDayInFuture, 'd MMMM yyyy')}`
                })
              ]
            }
          },
          {
            input: getFormData(today),
            output: { value: getFormData(today) }
          }
        ]
      },
      {
        description: 'Max days in the future of zero',
        component: /** @satisfies {DatePartsFieldComponent} */ ({
          title: 'Example date parts field',
          name: 'myComponent',
          type: ComponentType.DatePartsField,
          options: {
            maxDaysInFuture: 0
          }
        }),
        assertions: [
          {
            input: getFormData(OneDayInFuture),
            output: {
              value: getFormData(OneDayInFuture),
              errors: [
                expect.objectContaining({
                  text: `Example date parts field must be the same as or before ${format(today, 'd MMMM yyyy')}`
                })
              ]
            }
          },
          {
            input: getFormData(today),
            output: { value: getFormData(today) }
          }
        ]
      },
      {
        description: 'Max days in the past of zero',
        component: /** @satisfies {DatePartsFieldComponent} */ ({
          title: 'Example date parts field',
          name: 'myComponent',
          type: ComponentType.DatePartsField,
          options: {
            maxDaysInPast: 0
          }
        }),
        assertions: [
          {
            input: getFormData(OneDayInPast),
            output: {
              value: getFormData(OneDayInPast),
              errors: [
                expect.objectContaining({
                  text: `Example date parts field must be the same as or after ${format(today, 'd MMMM yyyy')}`
                })
              ]
            }
          },
          {
            input: getFormData(today),
            output: { value: getFormData(today) }
          }
        ]
      },
      {
        description: 'Earliest date option',
        component: /** @satisfies {DatePartsFieldComponent} */ ({
          title: 'Example date parts field',
          name: 'myComponent',
          type: ComponentType.DatePartsField,
          options: {
            earliestDate: format(OneDayInPast, 'yyyy-MM-dd')
          }
        }),
        assertions: [
          {
            input: getFormData(TwoDaysInPast),
            output: {
              value: getFormData(TwoDaysInPast),
              errors: [
                expect.objectContaining({
                  text: `Example date parts field must be the same as or after ${format(OneDayInPast, 'd MMMM yyyy')}`
                })
              ]
            }
          },
          {
            input: getFormData(today),
            output: { value: getFormData(today) }
          }
        ]
      },
      {
        description: 'Latest date option',
        component: /** @satisfies {DatePartsFieldComponent} */ ({
          title: 'Example date parts field',
          name: 'myComponent',
          type: ComponentType.DatePartsField,
          options: {
            latestDate: format(OneDayInFuture, 'yyyy-MM-dd')
          }
        }),
        assertions: [
          {
            input: getFormData(TwoDaysInFuture),
            output: {
              value: getFormData(TwoDaysInFuture),
              errors: [
                expect.objectContaining({
                  text: `Example date parts field must be the same as or before ${format(OneDayInFuture, 'd MMMM yyyy')}`
                })
              ]
            }
          },
          {
            input: getFormData(today),
            output: { value: getFormData(today) }
          }
        ]
      },
      {
        description: 'Optional fields',
        component: /** @satisfies {DatePartsFieldComponent} */ ({
          title: 'Example date parts field',
          name: 'myComponent',
          type: ComponentType.DatePartsField,
          options: {
            required: false
          }
        }),
        assertions: [
          {
            input: getFormData({
              day: '',
              month: '',
              year: ''
            }),
            output: {
              value: getFormData({
                day: '',
                month: '',
                year: ''
              })
            }
          }
        ]
      }
    ])('$description', ({ component: def, assertions }) => {
      /** @type {ComponentCollection} */
      let collection

      beforeEach(() => {
        collection = new ComponentCollection([def], { model })
      })

      it.each([...assertions])(
        'validates custom example',
        ({ input, output }) => {
          const result = collection.validate(input)
          expect(result).toEqual(output)
        }
      )
    })
  })

  describe('Validation with translator', () => {
    describe.each([
      {
        description: 'error description',
        def: /** @satisfies {DatePartsFieldComponent} */ ({
          title: 'Example date parts field',
          shortDescription: 'Example date parts',
          errorDescription: 'Example date error',
          name: 'myComponent',
          type: ComponentType.DatePartsField,
          options: {}
        }),
        expectedLabel: 'Example date error'
      },
      {
        description: 'short description',
        def: /** @satisfies {DatePartsFieldComponent} */ ({
          title: 'Example date parts field',
          shortDescription: 'Example date parts',
          name: 'myComponent',
          type: ComponentType.DatePartsField,
          options: {}
        }),
        expectedLabel: 'Example date parts'
      },
      {
        description: 'title',
        def: /** @satisfies {DatePartsFieldComponent} */ ({
          title: 'Example date parts field',
          name: 'myComponent',
          type: ComponentType.DatePartsField,
          options: {}
        }),
        expectedLabel: 'Example date parts field'
      }
    ])('Error label uses $description', ({ def, expectedLabel }) => {
      /** @type {ComponentCollection} */
      let collection

      beforeEach(() => {
        collection = new ComponentCollection([def], { model })
      })

      it('uses the label for missing date parts', () => {
        const result = collection.validate(
          getFormData({
            day: '',
            month: '',
            year: ''
          }),
          translator
        )

        expect(result.errors).toEqual([
          expect.objectContaining({
            text: `${expectedLabel} must include a day`
          }),
          expect.objectContaining({
            text: `${expectedLabel} must include a month`
          }),
          expect.objectContaining({
            text: `${expectedLabel} must include a year`
          })
        ])
      })

      it('uses the label for an invalid date', () => {
        const result = collection.validate(
          getFormData({
            day: '32',
            month: '1',
            year: '2024'
          }),
          translator
        )

        expect(result.errors).toEqual([
          expect.objectContaining({
            text: `${expectedLabel} must be a real date`
          })
        ])
      })
    })
  })

  describe('Custom validation messages', () => {
    const CUSTOM = 'Enter the date you moved in'

    const dateOptions = {
      earliestDate: '2010-01-01',
      latestDate: '2020-12-31'
    }

    const inputs = {
      missing: getFormData({ day: '', month: '', year: '' }),
      notANumber: getFormData({ day: 'abc', month: '1', year: '2015' }),
      outOfRange: getFormData({ day: '32', month: '1', year: '2015' }),
      notARealDate: getFormData({ day: '31', month: '2', year: '2015' }),
      beforeEarliest: getFormData({ day: '1', month: '1', year: '2009' }),
      afterLatest: getFormData({ day: '1', month: '1', year: '2021' })
    }

    describe('customValidationMessage', () => {
      /** @type {ComponentCollection} */
      let collection

      beforeEach(() => {
        const def = /** @satisfies {DatePartsFieldComponent} */ ({
          title: 'Example date parts field',
          name: 'myComponent',
          type: ComponentType.DatePartsField,
          options: { ...dateOptions, customValidationMessage: CUSTOM }
        })

        collection = new ComponentCollection([def], { model })
      })

      it.each(Object.entries(inputs))(
        'replaces every error for %s input',
        (_, input) => {
          const result = collection.validate(input, translator)

          const texts = result.errors?.map(({ text }) => text)
          expect(new Set(texts)).toEqual(new Set([CUSTOM]))
        }
      )

      it('keeps the link and context of a date range error', () => {
        const def = /** @satisfies {DatePartsFieldComponent} */ ({
          title: 'Example date parts field',
          name: 'myComponent',
          type: ComponentType.DatePartsField,
          options: dateOptions
        })

        const baseline = new ComponentCollection([def], { model }).validate(
          inputs.beforeEarliest,
          translator
        )
        const result = collection.validate(inputs.beforeEarliest, translator)

        expect(result.errors).toEqual(
          baseline.errors?.map((error) => ({ ...error, text: CUSTOM }))
        )
      })

      it('shows the message for a partly filled date', () => {
        const result = collection.validate(
          getFormData({ day: '1', month: '1', year: '' }),
          translator
        )

        expect(collection.getViewErrors(result.errors, translator)).toEqual([
          expect.objectContaining({ text: CUSTOM })
        ])
      })

      it('keeps the default messages of another date field on the page', () => {
        const other = /** @satisfies {DatePartsFieldComponent} */ ({
          title: 'Other date field',
          name: 'otherDate',
          type: ComponentType.DatePartsField,
          options: dateOptions
        })

        const def = /** @satisfies {DatePartsFieldComponent} */ ({
          title: 'Example date parts field',
          name: 'myComponent',
          type: ComponentType.DatePartsField,
          options: { ...dateOptions, customValidationMessage: CUSTOM }
        })

        const page = new ComponentCollection([def, other], { model })
        const result = page.validate(
          {
            ...inputs.notARealDate,
            otherDate__day: '31',
            otherDate__month: '2',
            otherDate__year: '2015'
          },
          translator
        )

        expect(result.errors).toEqual([
          expect.objectContaining({ href: '#myComponent__day', text: CUSTOM }),
          expect.objectContaining({
            href: '#otherDate__day',
            text: 'Other date field must be a real date'
          })
        ])
      })
    })

    describe('customValidationMessages', () => {
      /** @type {ComponentCollection} */
      let collection

      beforeEach(() => {
        const def = /** @satisfies {DatePartsFieldComponent} */ ({
          title: 'Example date parts field',
          name: 'myComponent',
          type: ComponentType.DatePartsField,
          options: {
            ...dateOptions,
            customValidationMessages: {
              'any.required': 'Enter the date you moved in',
              'number.max': 'Enter a day, month and year that are in range',
              'date.format': 'Enter a real date',
              'date.min': 'Date must be in 2010 or later',
              'date.max': 'Date must be in 2020 or earlier'
            }
          }
        })

        collection = new ComponentCollection([def], { model })
      })

      it.each([
        {
          description: 'missing',
          input: inputs.missing,
          texts: [
            'Enter the date you moved in',
            'Enter the date you moved in',
            'Enter the date you moved in'
          ]
        },
        {
          description: 'out of range',
          input: inputs.outOfRange,
          texts: ['Enter a day, month and year that are in range']
        },
        {
          description: 'not a real date',
          input: inputs.notARealDate,
          texts: ['Enter a real date']
        },
        {
          description: 'before the earliest date',
          input: inputs.beforeEarliest,
          texts: ['Date must be in 2010 or later']
        },
        {
          description: 'after the latest date',
          input: inputs.afterLatest,
          texts: ['Date must be in 2020 or earlier']
        },
        {
          description: 'not a number, which has no custom message',
          input: inputs.notANumber,
          texts: ['Example date parts field must include a day']
        }
      ])('uses the message for $description input', ({ input, texts }) => {
        const result = collection.validate(input, translator)

        expect(result.errors?.map(({ text }) => text)).toEqual(texts)
      })
    })
  })

  describe('sub-field title key constants', () => {
    /** @type {DatePartsField} */
    let dateParts

    beforeEach(() => {
      /** @type {DatePartsFieldComponent} */
      const def = {
        title: 'Date of birth',
        name: 'dob',
        type: ComponentType.DatePartsField,
        options: {}
      }
      const coll = new ComponentCollection([def], { model })
      dateParts = /** @type {DatePartsField} */ (coll.fields[0])
    })

    it('stores day sub-field title as i18next key constant', () => {
      expect(dateParts.collection.fields[0].title).toBe(
        'components.dateField.day'
      )
    })

    it('stores month sub-field title as i18next key constant', () => {
      expect(dateParts.collection.fields[1].title).toBe(
        'components.dateField.month'
      )
    })

    it('stores year sub-field title as i18next key constant', () => {
      expect(dateParts.collection.fields[2].title).toBe(
        'components.dateField.year'
      )
    })
  })
})

/**
 * Date field view model
 * @param {Date} date
 * @param {string} name
 * @param {Partial<DateInputItem>} [overrides]
 * @returns {DateInputItem}
 */
function getViewModel(date, name, overrides) {
  const payload = getFormData(date)

  const fieldName = `myComponent__${name}`
  const fieldValue = overrides?.value ?? payload[fieldName]
  const fieldClasses = overrides?.classes ?? expect.any(String)

  return {
    label: expect.objectContaining(
      overrides?.label ?? {
        text: expect.any(String)
      }
    ),
    name: fieldName,
    id: fieldName,
    value: /** @type {DateInputItem['value']} */ (fieldValue),
    classes: fieldClasses
  }
}

/**
 * Date form data
 * @param {Date | FormPayload} date
 * @returns {FormPayload}
 */
function getFormData(date) {
  if (date instanceof Date) {
    date = {
      day: date.getDate(),
      month: date.getMonth() + 1,
      year: date.getFullYear()
    }
  }

  return {
    myComponent__day: date.day,
    myComponent__month: date.month,
    myComponent__year: date.year
  }
}

/**
 * Date session state
 * @param {Date | FormPayload} date
 * @returns {FormState}
 */
function getFormState(date) {
  const [day, month, year] = Object.values(getFormData(date))

  return {
    myComponent__day: day ?? null,
    myComponent__month: month ?? null,
    myComponent__year: year ?? null
  }
}

/**
 * @import { DatePartsFieldComponent } from '@defra/forms-model'
 * @import { DatePartsField } from '~/src/server/plugins/engine/components/DatePartsField.js'
 * @import { Field } from '~/src/server/plugins/engine/components/helpers/components.js'
 * @import { DateInputItem } from '~/src/server/plugins/engine/components/types.js'
 * @import { ErrorMessageTemplateList, FormPayload, FormState } from '~/src/server/plugins/engine/types.js'
 */
