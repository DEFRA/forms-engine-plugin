import { ComponentType, type MonthYearFieldComponent } from '@defra/forms-model'
import { format, isValid, parse } from 'date-fns'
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
  type MonthYearState,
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

export class MonthYearField extends FormComponent {
  declare options: MonthYearFieldComponent['options']
  declare formSchema: ObjectSchema<FormPayload>
  declare stateSchema: ObjectSchema<FormState>
  declare collection: ComponentCollection

  constructor(
    def: MonthYearFieldComponent,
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
          name: `${name}__month`,
          title: 'components.monthYearField.month',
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
          title: 'components.monthYearField.year',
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
        custom: getValidatorMonthYear(this),
        peers: [`${name}__month`, `${name}__year`]
      }
    )

    this.options = options
    this.formSchema = this.collection.formSchema
    this.stateSchema = this.collection.stateSchema
  }

  getFormValueFromState(state: FormSubmissionState) {
    const value = super.getFormValueFromState(state)
    return MonthYearField.isMonthYear(value) ? value : undefined
  }

  getDisplayStringFromFormValue(
    value: MonthYearState | undefined,
    translator: Translator = this.model.createTranslator()
  ): string {
    if (!value) {
      return ''
    }

    const date = new Date()
    // Force to first day of month in case current date was say 31st and specified month has fewer than 31 days
    date.setDate(1)
    date.setMonth(value.month - 1)

    const monthString = formatDateForLanguage(date, 'LLLL', translator.language)
    return `${monthString} ${value.year}`
  }

  getDisplayStringFromState(
    state: FormSubmissionState,
    translator: Translator = this.model.createTranslator()
  ) {
    const value = this.getFormValueFromState(state)

    return this.getDisplayStringFromFormValue(value, translator)
  }

  getContextValueFromFormValue(
    value: MonthYearState | undefined
  ): string | null {
    if (
      !value ||
      !isValid(
        parseStrictDate(
          value,
          `${value.year}-${value.month}-01`,
          'yyyy-MM-dd',
          new Date()
        )
      )
    ) {
      return null
    }

    return format(`${value.year}-${value.month}-01`, 'yyyy-MM')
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
    return MonthYearField.isMonthYear(value)
  }

  /**
   * For error preview page that shows all possible errors on a component
   */
  getAllPossibleErrors(): ErrorMessageTemplateList {
    return MonthYearField.getAllPossibleErrors()
  }

  /**
   * Static version of getAllPossibleErrors that doesn't require a component instance.
   */
  static getAllPossibleErrors(): ErrorMessageTemplateList {
    return {
      baseErrors: [
        { type: 'required', template: messageTemplate.required },
        {
          type: 'dateFormatMonth',
          template: '{{#label}} must include a month'
        },
        { type: 'dateFormatYear', template: '{{#label}} must include a year' }
      ],
      advancedSettingsErrors: [
        { type: 'dateEarliest', template: messageTemplate.dateMin },
        { type: 'dateLatest', template: messageTemplate.dateMax }
      ]
    }
  }

  static isMonthYear(
    value?: FormStateValue | FormState
  ): value is MonthYearState {
    return (
      isFormState(value) &&
      NumberField.isNumber(value.month) &&
      NumberField.isNumber(value.year)
    )
  }
}

export function getValidatorMonthYear(component: MonthYearField) {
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
      `${values.year}-${values.month}-01`,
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
    const earliestDate = options.earliestMonthYear
      ? new Date(`${options.earliestMonthYear}-01`)
      : undefined

    if (earliestDate && date < earliestDate) {
      return createCustomValidationError(helpers, options, 'date.min', {
        ...context,
        limit: earliestDate
      })
    }

    // Maximum date from today
    const latestDate = options.latestMonthYear
      ? new Date(`${options.latestMonthYear}-01`)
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
