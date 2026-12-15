import { ComponentType } from '@defra/forms-model'

import { config } from '~/src/config/index.js'
import { ListFormComponent } from '~/src/server/plugins/engine/components/ListFormComponent.js'
import { escapeMarkdown } from '~/src/server/plugins/engine/components/helpers/index.js'
import * as Components from '~/src/server/plugins/engine/components/index.js'
import { markdown } from '~/src/server/plugins/engine/components/markdownParser.js'
import { UnknownComponentTypeError } from '~/src/server/plugins/engine/errors.js'

// All component instances
/* eslint-disable jsdoc/valid-types -- the JSDoc type parser rejects indexed access on `typeof`; tsc reads it */
/**
 * @typedef {InstanceType<(typeof Components)[keyof typeof Components]>} Component
 */
/* eslint-enable jsdoc/valid-types */

// Field component instances only
/**
 * @typedef {InstanceType<
 *   typeof Components.AutocompleteField
 *   | typeof Components.RadiosField
 *   | typeof Components.YesNoField
 *   | typeof Components.CheckboxesField
 *   | typeof Components.DatePartsField
 *   | typeof Components.DeclarationField
 *   | typeof Components.EastingNorthingField
 *   | typeof Components.EmailAddressField
 *   | typeof Components.LatLongField
 *   | typeof Components.MonthYearField
 *   | typeof Components.MultilineTextField
 *   | typeof Components.NationalGridFieldNumberField
 *   | typeof Components.NumberField
 *   | typeof Components.OsGridRefField
 *   | typeof Components.SelectField
 *   | typeof Components.TelephoneNumberField
 *   | typeof Components.TextField
 *   | typeof Components.UkAddressField
 *   | typeof Components.FileUploadField
 *   | typeof Components.HiddenField
 *   | typeof Components.TrackingField
 *   | typeof Components.PaymentField
 *   | typeof Components.GeospatialField
 * >} Field
 */

// Guidance component instances only
/**
 * @typedef {InstanceType<typeof Components.Details>
 *   | InstanceType<typeof Components.Html>
 *   | InstanceType<typeof Components.Markdown>
 *   | InstanceType<typeof Components.InsetText>
 *   | InstanceType<typeof Components.List>
 *   | InstanceType<typeof Components.NotificationBanner>} Guidance
 */

// List component instances only
/**
 * @typedef {InstanceType<
 *   typeof Components.AutocompleteField
 *   | typeof Components.CheckboxesField
 *   | typeof Components.RadiosField
 *   | typeof Components.SelectField
 *   | typeof Components.YesNoField
 * >} ListField
 */

export const designerUrl = config.get('designerUrl')

// Re-export markdown from its own module to avoid circular dependencies
export { markdown } from '~/src/server/plugins/engine/components/markdownParser.js'

/**
 * Filter known components with lists
 * @param {Partial<Component>} [field]
 * @returns {field is ListFormComponent}
 */
export function hasListFormField(field) {
  return !!field && field.type !== undefined && isListFieldType(field.type)
}

/**
 * @param {ComponentType} [type]
 * @returns {type is ListField['type']}
 */
export function isListFieldType(type) {
  const allowedTypes = [
    ComponentType.AutocompleteField,
    ComponentType.CheckboxesField,
    ComponentType.RadiosField,
    ComponentType.SelectField,
    ComponentType.YesNoField
  ]

  return !!type && allowedTypes.includes(type)
}

/**
 * Create field instance for each {@link ComponentDef} type
 * @param {ComponentDef} def
 * @param {ConstructorParameters<typeof ComponentBase>[1]} options
 * @returns {Component}
 */
export function createComponent(def, options) {
  /** @type {Component | undefined} */
  let component

  switch (def.type) {
    case ComponentType.AutocompleteField:
      component = new Components.AutocompleteField(def, options)
      break

    case ComponentType.CheckboxesField:
      component = new Components.CheckboxesField(def, options)
      break

    case ComponentType.DatePartsField:
      component = new Components.DatePartsField(def, options)
      break

    case ComponentType.DeclarationField:
      component = new Components.DeclarationField(def, options)
      break

    case ComponentType.Details:
      component = new Components.Details(def, options)
      break

    case ComponentType.EmailAddressField:
      component = new Components.EmailAddressField(def, options)
      break

    case ComponentType.Html:
      component = new Components.Html(def, options)
      break

    case ComponentType.InsetText:
      component = new Components.InsetText(def, options)
      break

    case ComponentType.List:
      component = new Components.List(def, options)
      break

    case ComponentType.Markdown:
      component = new Components.Markdown(def, options)
      break

    case ComponentType.NotificationBanner:
      component = new Components.NotificationBanner(def, options)
      break

    case ComponentType.MultilineTextField:
      component = new Components.MultilineTextField(def, options)
      break

    case ComponentType.NumberField:
      component = new Components.NumberField(def, options)
      break

    case ComponentType.RadiosField:
      component = new Components.RadiosField(def, options)
      break

    case ComponentType.SelectField:
      component = new Components.SelectField(def, options)
      break

    case ComponentType.TelephoneNumberField:
      component = new Components.TelephoneNumberField(def, options)
      break

    case ComponentType.TextField:
      component = new Components.TextField(def, options)
      break

    case ComponentType.UkAddressField:
      component = new Components.UkAddressField(def, options)
      break

    case ComponentType.YesNoField:
      component = new Components.YesNoField(def, options)
      break

    case ComponentType.MonthYearField:
      component = new Components.MonthYearField(def, options)
      break

    case ComponentType.FileUploadField:
      component = new Components.FileUploadField(def, options)
      break

    case ComponentType.EastingNorthingField:
      component = new Components.EastingNorthingField(def, options)
      break

    case ComponentType.OsGridRefField:
      component = new Components.OsGridRefField(def, options)
      break

    case ComponentType.NationalGridFieldNumberField:
      component = new Components.NationalGridFieldNumberField(def, options)
      break

    case ComponentType.LatLongField:
      component = new Components.LatLongField(def, options)
      break

    case ComponentType.HiddenField:
      component = new Components.HiddenField(def, options)
      break

    case ComponentType.TrackingField:
      component = new Components.TrackingField(def, options)
      break

    case ComponentType.PaymentField:
      component = new Components.PaymentField(def, options)
      break

    case ComponentType.GeospatialField:
      component = new Components.GeospatialField(def, options)
      break
  }

  if (typeof component === 'undefined') {
    throw new UnknownComponentTypeError(def.type)
  }

  return component
}

/**
 * Get formatted answer for a field
 * @param {Field} field
 * @param {FormState} state
 * @param {{
 *   format: 'data' | 'email' | 'summary'
 * }} [options] - format: `data` (Submission data), `email` (GOV.UK Notify emails) or `summary` (Check answers summary)
 * @param {Translator} [translator]
 */
export function getAnswer(
  field,
  state,
  options,
  translator = field.model.createTranslator()
) {
  const format = options === undefined ? 'summary' : options.format

  // Use escaped display text for GOV.UK Notify emails
  if (format === 'email') {
    return getAnswerMarkdown(field, state, { format: 'email' }, translator)
  }

  // Use context value for submission data
  if (format === 'data') {
    const context = field.getContextValueFromState(state)
    return context?.toString() ?? ''
  }

  // Use display HTML for check answers summary (multi line)
  if (
    field instanceof ListFormComponent ||
    field instanceof Components.MultilineTextField ||
    field instanceof Components.UkAddressField ||
    field instanceof Components.EastingNorthingField ||
    field instanceof Components.LatLongField
  ) {
    return markdown
      .parse(
        getAnswerMarkdown(field, state, { format: 'summary' }, translator),
        { async: false }
      )
      .trim()
  }

  // Use display text for check answers summary (single line)
  return field.getDisplayStringFromState(state, translator)
}

/**
 * Get formatted answer for a field (Markdown only)
 * @param {Field} field
 * @param {FormState} state
 * @param {{
 *   format: 'email' | 'summary'
 * }} [options] - format: `email` (GOV.UK Notify emails) or `summary` (Check answers summary)
 * @param {Translator} [translator]
 */
export function getAnswerMarkdown(
  field,
  state,
  options,
  translator = field.model.createTranslator()
) {
  const format = options === undefined ? 'summary' : options.format
  const answer = field.getDisplayStringFromState(state, translator)

  // Use escaped display text
  let answerEscaped = `${escapeMarkdown(answer)}\n`

  if (field instanceof Components.FileUploadField) {
    const files = field.getFormValueFromState(state)

    // Skip empty files
    if (!files?.length) {
      return answerEscaped
    }

    answerEscaped = `${escapeMarkdown(answer)}:\n\n`

    // Append bullet points
    answerEscaped += files
      .map(({ status }) => {
        const { file } = status.form
        const filename = escapeMarkdown(file.filename)
        return `* [${filename}](${designerUrl}/file-download/${file.fileId})\n`
      })
      .join('')
  } else if (field instanceof ListFormComponent) {
    const values = new Set([field.getContextValueFromState(state)].flat())
    const items = field.items.filter(({ value }) => values.has(value))

    // Skip empty values
    if (!items.length) {
      return answerEscaped
    }

    answerEscaped = ''

    // Append bullet points
    answerEscaped += items
      .map((item) => {
        const resolvedText = translator.tListItem(item, 'text') || item.text
        const label = escapeMarkdown(resolvedText)
        const value = escapeMarkdown(`(${item.value})`)

        let line = label

        // Prepend bullet points for checkboxes only
        if (field instanceof Components.CheckboxesField) {
          line = `* ${line}`
        }

        // Append raw values in parentheses
        // e.g. `* None of the above (false)`
        return format === 'email' &&
          `${item.value}`.toLowerCase() !== item.text.toLowerCase()
          ? `${line} ${value}\n`
          : `${line}\n`
      })
      .join('')
  } else if (field instanceof Components.MultilineTextField) {
    // Preserve Multiline text new lines
    answerEscaped = answer
      .split(/(?:\r?\n)+/)
      .map(escapeMarkdown)
      .join('\n')
      .concat('\n')
  } else if (field instanceof Components.UkAddressField) {
    // Format UK addresses into new lines
    answerEscaped = (field.getContextValueFromState(state) ?? [])
      .map(escapeMarkdown)
      .join('\n')
      .concat('\n')
  } else if (
    field instanceof Components.EastingNorthingField ||
    field instanceof Components.LatLongField
  ) {
    answerEscaped = answer ? `${answer}\n` : ''
  } else if (field instanceof Components.GeospatialField) {
    const features = field.getFormValueFromState(state)
    const value = field.getDisplayStringFromFormValue(features, translator)

    answerEscaped = value ? `${value}\n` : ''
  }

  return answerEscaped
}

/**
 * @import { ComponentDef } from '@defra/forms-model'
 * @import { ComponentBase } from '~/src/server/plugins/engine/components/ComponentBase.js'
 * @import { Translator } from '~/src/server/plugins/engine/i18n/types.js'
 * @import { FormState } from '~/src/server/plugins/engine/types.js'
 */
