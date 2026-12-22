import { ComponentType, type DatePartsFieldComponent } from '@defra/forms-model'
import { add, format, isValid, parse, startOfToday, sub } from 'date-fns'
import {
  type Context,
  type CustomValidator,
  type LanguageMessages,
  type ObjectSchema
} from 'joi'

import { ComponentCollection } from '~/src/server/plugins/engine/components/ComponentCollection.js'
import {
  FormComponent,
  isFormState,
  isFormValue
} from '~/src/server/plugins/engine/components/FormComponent.js'
import { NumberField } from '~/src/server/plugins/engine/components/NumberField.js'
import {
  createCustomValidationError,
  withCustomValidationOverrides
} from '~/src/server/plugins/engine/components/helpers/index.js'
import {
  type DateInputItem,
  type DatePartsState,
  type RenderContext
} from '~/src/server/plugins/engine/components/types.js'
import { parseStrictDate } from '~/src/server/plugins/engine/date-helper.js'
import { buildValidationMessages } from '~/src/server/plugins/engine/i18n/buildValidationMessages.js'
import { type Translator } from '~/src/server/plugins/engine/i18n/types.js'
import { messageTemplate } from '~/src/server/plugins/engine/pageControllers/validationOptions.js'
import {
  type ErrorMessageTemplateList,
  type FormPayload,
  type FormState,
  type FormStateValue,
  type FormSubmissionState
} from '~/src/server/plugins/engine/types.js'
import { formatDateForLanguage } from '~/src/server/plugins/payment/helper.js'

export class DatePartsField extends FormComponent {
  declare options: DatePartsFieldComponent['options']
  declare formSchema: ObjectSchema<FormPayload>
  declare stateSchema: ObjectSchema<FormState>
  declare collection: ComponentCollection

  constructor(
    def: DatePartsFieldComponent,
    props: ConstructorParameters<typeof FormComponent>[1]
  ) {
    super(def, props)

    const { name, options } = def

    const isRequired = options.required !== false

    const customValidationMessages = {
      'any.required': messageTemplate.objectMissing,
      'number.base': messageTemplate.objectMissing,
      'number.precision': messageTemplate.dateFormat,
      'number.integer': messageTemplate.dateFormat,
      'number.unsafe': messageTemplate.dateFormat,
      'number.min': messageTemplate.dateFormat,
      'number.max': messageTemplate.dateFormat,
      ...options.customValidationMessages
    } as LanguageMessages

    this.collection = new ComponentCollection(
      [
        {
          type: ComponentType.NumberField,
          name: `${name}__day`,
          title: 'components.dateField.day',
          schema: { min: 1, max: 31, precision: 0 },
          options: {
            required: isRequired,
            optionalText: true,
            classes: 'govuk-input--width-2',
            customValidationMessage: options.customValidationMessage,
            customValidationMessages
          }
        },
        {
          type: ComponentType.NumberField,
          name: `${name}__month`,
          title: 'components.dateField.month',
          schema: { min: 1, max: 12, precision: 0 },
          options: {
            required: isRequired,
            optionalText: true,
            classes: 'govuk-input--width-2',
            customValidationMessage: options.customValidationMessage,
            customValidationMessages
          }
        },
        {
          type: ComponentType.NumberField,
          name: `${name}__year`,
          title: 'components.dateField.year',
          schema: { min: 1000, max: 3000, precision: 0 },
          options: {
            required: isRequired,
            optionalText: true,
            classes: 'govuk-input--width-4',
            customValidationMessage: options.customValidationMessage,
            customValidationMessages
          }
        }
      ],
      { ...props, parent: this },
      {
        custom: getValidatorDate(this),
        peers: [`${name}__day`, `${name}__month`, `${name}__year`]
      }
    )

    this.options = options
    this.formSchema = this.collection.formSchema
    this.stateSchema = this.collection.stateSchema
  }

  getFormValueFromState(state: FormSubmissionState) {
    const value = super.getFormValueFromState(state)
    return this.isState(value) ? value : undefined
  }

  getDisplayStringFromFormValue(
    formValue: DatePartsState | undefined,
    translator: Translator = this.model.createTranslator()
  ) {
    if (!formValue) {
      return ''
    }

    return formatDateForLanguage(
      `${formValue.year}-${formValue.month}-${formValue.day}`,
      'd MMMM yyyy',
      translator.language
    )
  }

  getDisplayStringFromState(
    state: FormSubmissionState,
    translator: Translator = this.model.createTranslator()
  ) {
    const value = this.getFormValueFromState(state)

    return this.getDisplayStringFromFormValue(value, translator)
  }

  getContextValueFromFormValue(value: DatePartsState | undefined) {
    if (
      !value ||
      !isValid(
        parseStrictDate(
          value,
          `${value.year}-${value.month}-${value.day}`,
          'yyyy-MM-dd',
          new Date()
        )
      )
    ) {
      return null
    }

    return format(`${value.year}-${value.month}-${value.day}`, 'yyyy-MM-dd')
  }

  getContextValueFromState(state: FormSubmissionState) {
    const value = this.getFormValueFromState(state)

    return this.getContextValueFromFormValue(value)
  }

  getValidationMessagesOverride(translator: Translator) {
    const { customValidationMessage, customValidationMessages } = this.options
    const { t } = translator
    const defaults = {
      'any.required': buildValidationMessages(t).objectMissing,
      'number.base': buildValidationMessages(t).objectMissing,
      'number.precision': buildValidationMessages(t).dateFormat,
      'number.integer': buildValidationMessages(t).dateFormat,
      'number.unsafe': buildValidationMessages(t).dateFormat,
      'number.min': buildValidationMessages(t).dateFormat,
      'number.max': buildValidationMessages(t).dateFormat
    }
    const messages = withCustomValidationOverrides(
      defaults,
      customValidationMessage,
      customValidationMessages
    )
    return {
      [`${this.name}__day`]: messages,
      [`${this.name}__month`]: messages,
      [`${this.name}__year`]: messages
    }
  }

  getViewModel(context: RenderContext) {
    const { errors } = context

    const { collection, name } = this

    const viewModel = super.getViewModel(context)
    let { fieldset, label } = viewModel

    // Check for component errors only
    const hasError = errors?.some((error) => error.name === name)

    // Use the component collection to generate the subitems
    const items: DateInputItem[] = collection
      .getViewModel(context)
      .map(({ model }) => {
        let { label, type, value, classes, errorMessage } = model

        if (label) {
          label.toString = () => label.text // Date component uses string labels
        }

        if (hasError || errorMessage) {
          classes = `${classes} govuk-input--error`.trim()
        }

        // Allow any `toString()`-able value so non-numeric
        // values are shown alongside their error messages
        if (!isFormValue(value)) {
          value = undefined
        }

        return {
          label,
          id: model.id,
          name: model.name,
          type,
          value,
          classes
        }
      })

    fieldset ??= {
      legend: {
        text: label.text,
        classes: 'govuk-fieldset__legend--m'
      }
    }

    return {
      ...viewModel,
      fieldset,
      items
    }
  }

  isState(value?: FormStateValue | FormState) {
    return DatePartsField.isDateParts(value)
  }

  /**
   * For error preview page that shows all possible errors on a component
   */
  getAllPossibleErrors(): ErrorMessageTemplateList {
    return DatePartsField.getAllPossibleErrors()
  }

  /**
   * Static version of getAllPossibleErrors that doesn't require a component instance.
   */
  static getAllPossibleErrors(): ErrorMessageTemplateList {
    return {
      baseErrors: [
        { type: 'required', template: messageTemplate.required },
        { type: 'dateFormat', template: messageTemplate.dateFormat },
        { type: 'dateFormatDay', template: '{{#label}} must include a day' },
        {
          type: 'dateFormatMonth',
          template: '{{#label}} must include a month'
        },
        { type: 'dateFormatYear', template: '{{#label}} must include a year' }
      ],
      advancedSettingsErrors: [
        { type: 'dateMin', template: messageTemplate.dateMin },
        { type: 'dateMax', template: messageTemplate.dateMax },
        { type: 'dateEarliest', template: messageTemplate.dateMin },
        { type: 'dateLatest', template: messageTemplate.dateMax }
      ]
    }
  }

  static isDateParts(
    value?: FormStateValue | FormState
  ): value is DatePartsState {
    return (
      isFormState(value) &&
      NumberField.isNumber(value.day) &&
      NumberField.isNumber(value.month) &&
      NumberField.isNumber(value.year)
    )
  }
}

export function getValidatorDate(component: DatePartsField) {
  const validator: CustomValidator = (payload: FormPayload, helpers) => {
    const { collection, name, options } = component

    const values = component.getFormValueFromState(
      component.getStateFromValidForm(payload)
    )

    const context: Context = {
      missing: collection.keys,
      key: name
    }

    if (!component.isState(values)) {
      return options.required !== false
        ? createCustomValidationError(
            helpers,
            options,
            'object.required',
            context
          )
        : payload
    }

    const date = parse(
      `${values.year}-${values.month}-${values.day}`,
      'yyyy-MM-dd',
      new Date()
    )

    if (!isValid(date)) {
      return createCustomValidationError(
        helpers,
        options,
        'date.format',
        context
      )
    }

    // Minimum date from today
    const dateMin =
      options.maxDaysInPast || options.maxDaysInPast === 0
        ? sub(startOfToday(), { days: options.maxDaysInPast })
        : undefined

    if (dateMin && date < dateMin) {
      return createCustomValidationError(helpers, options, 'date.min', {
        ...context,
        limit: dateMin
      })
    }

    // Maximum date from today
    const dateMax =
      options.maxDaysInFuture || options.maxDaysInFuture === 0
        ? add(startOfToday(), { days: options.maxDaysInFuture })
        : undefined

    if (dateMax && date > dateMax) {
      return createCustomValidationError(helpers, options, 'date.max', {
        ...context,
        limit: dateMax
      })
    }

    // Minimum date from today
    const earliestDate = options.earliestDate
      ? new Date(options.earliestDate)
      : undefined

    if (earliestDate && date < earliestDate) {
      return createCustomValidationError(helpers, options, 'date.min', {
        ...context,
        limit: earliestDate
      })
    }

    // Maximum date from today
    const latestDate = options.latestDate
      ? new Date(options.latestDate)
      : undefined

    if (latestDate && date > latestDate) {
      return createCustomValidationError(helpers, options, 'date.max', {
        ...context,
        limit: latestDate
      })
    }

    return payload
  }

  return validator
}
