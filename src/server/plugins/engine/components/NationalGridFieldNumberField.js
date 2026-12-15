import { EN_GB } from '~/src/server/constants.js'
import { LocationFieldBase } from '~/src/server/plugins/engine/components/LocationFieldBase.js'
import { createLowerFirstExpression } from '~/src/server/plugins/engine/components/helpers/index.js'
import { t } from '~/src/server/plugins/engine/i18n/index.js'

/** Translation key for the message shown when the value has the wrong format */
const PATTERN_MESSAGE_KEY = 'components.nationalGridField.pattern'

/** Translation key for the message shown when the value is missing */
const REQUIRED_MESSAGE_KEY = 'components.nationalGridField.required'

// Regex for OS national grid field references (NGFR)
// Validates specific valid OS grid letter combinations with:
// - 2 letters & 8 digits in 2 blocks of 4 e.g. ST 6789 6789
const NATIONAL_GRID_FIELD_NUMBER_PATTERN =
  /^((([sS]|[nN])[a-hA-Hj-zJ-Z])|(([tT]|[oO])[abfglmqrvwABFGLMQRVW])|([hH][l-zL-Z])|([jJ][lmqrvwLMQRVW]))\s?([0-9]{4})\s?([0-9]{4})$/

export class NationalGridFieldNumberField extends LocationFieldBase {
  /** @type {NationalGridFieldNumberFieldComponent['options']} */
  // @ts-expect-error TS2729: the base constructor has already set it
  options = this.options

  /**
   * @protected
   * @param {Translator | undefined} translator
   */
  getValidationConfig(translator) {
    return {
      pattern: NATIONAL_GRID_FIELD_NUMBER_PATTERN,
      patternErrorMessage: createLowerFirstExpression(
        translator
          ? translator.t(PATTERN_MESSAGE_KEY)
          : t(PATTERN_MESSAGE_KEY, EN_GB)
      ),
      requiredMessage: createLowerFirstExpression(
        translator
          ? translator.t(REQUIRED_MESSAGE_KEY)
          : t(REQUIRED_MESSAGE_KEY, EN_GB)
      )
    }
  }

  /**
   * @protected
   */
  getErrorTemplates() {
    return [
      {
        type: 'pattern',
        template: createLowerFirstExpression(t(PATTERN_MESSAGE_KEY, 'en-GB'))
      }
    ]
  }

  /**
   * Static version of getAllPossibleErrors that doesn't require a component instance.
   * @returns {ErrorMessageTemplateList}
   */
  static getAllPossibleErrors() {
    return {
      baseErrors: [
        {
          type: 'required',
          template: createLowerFirstExpression(t(REQUIRED_MESSAGE_KEY, 'en-GB'))
        },
        {
          type: 'pattern',
          template: createLowerFirstExpression(t(PATTERN_MESSAGE_KEY, 'en-GB'))
        }
      ],
      advancedSettingsErrors: []
    }
  }
}

/**
 * @import { NationalGridFieldNumberFieldComponent } from '@defra/forms-model'
 * @import { Translator } from '~/src/server/plugins/engine/i18n/types.js'
 * @import { ErrorMessageTemplateList } from '~/src/server/plugins/engine/types.js'
 */
