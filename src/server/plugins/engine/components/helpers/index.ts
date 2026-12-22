import { type ComponentDef } from '@defra/forms-model'
import joi, {
  type Context,
  type CustomHelpers,
  type JoiExpression,
  type LanguageMessages,
  type ReferenceOptions
} from 'joi'
import lowerFirst from 'lodash/lowerFirst.js'

import { type Translator } from '~/src/server/plugins/engine/i18n/types.js'

/**
 * Prevent Markdown formatting
 * @see {@link https://pandoc.org/chunkedhtml-demo/8.11-backslash-escapes.html}
 */
export function escapeMarkdown(answer: string) {
  const punctuation = [
    '`',
    "'",
    '*',
    '_',
    '{',
    '}',
    '[',
    ']',
    '(',
    ')',
    '#',
    '>',
    '+',
    '-',
    '.',
    '!'
  ]

  for (const character of punctuation) {
    answer = answer.replaceAll(character, `\\${character}`)
  }

  return answer
}

export const addClassOptionIfNone = (
  options: Extract<ComponentDef, { options: { classes?: string } }>['options'],
  className: string
) => {
  options.classes ??= className
}

/**
 * Applies lowerFirst but preserves capitalisation of proper nouns
 * like "National Grid", "Ordnance Survey" and "OS".
 */
export function lowerFirstPreserveProperNouns(text: string): string {
  const result = lowerFirst(text)
  return result
    .replace(/\bnational [Gg]rid\b/g, 'National Grid')
    .replace(/\bordnance [Ss]urvey\b/g, 'Ordnance Survey')
    .replace(/\b[oO][sS]\b/g, 'OS')
}

/**
 * Configuration for Joi expressions that use lowerFirst function
 */
export const lowerFirstExpressionOptions = {
  functions: {
    lowerFirst: lowerFirstPreserveProperNouns
  }
} as ReferenceOptions

/**
 * Creates a Joi expression with lowerFirst function support
 * Used for error messages in location field components
 */
export const createLowerFirstExpression = (template: string): JoiExpression =>
  joi.expression(template, lowerFirstExpressionOptions) as JoiExpression

/**
 * Joi's own LanguageMessages type only allows string values, but
 * buildValidationMessages() returns JoiExpression for templated messages,
 * which Joi accepts at runtime. This type covers both.
 */
type TranslatedValidationMessages = Record<string, string | JoiExpression>

/**
 * Keep the form author's custom validation message for any key they set,
 * so translated defaults only fill in the keys the author left blank.
 * A single customValidationMessage covers every key in the schema.
 */
export function withCustomValidationOverrides(
  defaults: TranslatedValidationMessages,
  customValidationMessage?: string,
  customValidationMessages?: LanguageMessages
): LanguageMessages {
  const messages: TranslatedValidationMessages = {}

  // A global override for all messages is the value for all scenarios
  if (customValidationMessage) {
    for (const key of Object.keys(defaults)) {
      messages[key] = customValidationMessage
    }

    return messages as LanguageMessages
  }

  // A default only fills a key that the user has not configured
  const authorKeys = Object.keys(customValidationMessages ?? {})

  for (const [key, message] of Object.entries(defaults)) {
    if (!authorKeys.includes(key)) {
      messages[key] = message
    }
  }

  return messages as LanguageMessages
}

/**
 * Creates a custom validator error with the author's custom message, if set.
 * The message goes on the error, not on the schema, because a page joins all
 * its fields into one schema.
 * @param helpers - the custom validator helpers
 * @param options - the component options
 * @param options.customValidationMessage - the message for all errors
 * @param options.customValidationMessages - the messages for each error code
 * @param code - the Joi error code, for example `date.min`
 * @param local - the message template values, for example `limit`
 */
export function createCustomValidationError(
  helpers: CustomHelpers,
  options: {
    customValidationMessage?: string
    customValidationMessages?: LanguageMessages
  },
  code: string,
  local?: Context
) {
  const { customValidationMessage, customValidationMessages } = options

  if (customValidationMessage) {
    return helpers.message({ custom: customValidationMessage }, local)
  }

  const custom = customValidationMessages?.[code]

  return typeof custom === 'string' && custom
    ? helpers.message({ custom }, local)
    : helpers.error(code, local)
}

/**
 * Translate a component label, in precedence order of errorDescription, then shortDesciption, then title
 * @param {ComponentDef} component
 * @param {Translator} translator
 */
export function getTranslatedLabel(
  component: ComponentDef,
  translator: Translator
) {
  const { tComponent } = translator
  const translatedLabel =
    tComponent(component, 'errorDescription') ||
    tComponent(component, 'shortDescription') ||
    tComponent(component, 'title')
  return translatedLabel
}
