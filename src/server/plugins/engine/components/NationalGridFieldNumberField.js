import { EN_GB } from '~/src/server/constants.js'
import { LocationFieldBase } from '~/src/server/plugins/engine/components/LocationFieldBase.js'
import { createLowerFirstExpression } from '~/src/server/plugins/engine/components/helpers/index.js'
import { t } from '~/src/server/plugins/engine/i18n/index.js'

/** Translation key for the message shown when the value has the wrong format */
const PATTERN_MESSAGE_KEY = 'components.nationalGridField.pattern'

/** Translation key for the message shown when the value is missing */
const REQUIRED_MESSAGE_KEY = 'components.nationalGridField.required'

/** Grid squares that start with S or N, such as ST or NY */
const S_N_SQUARES = '(([sS]|[nN])[a-hA-Hj-zJ-Z])'

/** Grid squares that start with T or O, such as TQ or OV */
const T_O_SQUARES = '(([tT]|[oO])[abfglmqrvwABFGLMQRVW])'

/** Grid squares that start with H, such as HU */
const H_SQUARES = '([hH][l-zL-Z])'

/** Grid squares that start with J, such as JM */
const J_SQUARES = '([jJ][lmqrvwLMQRVW])'

/** The two letters of any valid OS grid square */
const GRID_SQUARE_LETTERS = `(${[S_N_SQUARES, T_O_SQUARES, H_SQUARES, J_SQUARES].join('|')})`

/** Two blocks of 4 digits, with an optional space between them */
const DIGIT_BLOCKS = String.raw`\s?([0-9]{4})\s?([0-9]{4})`

/**
 * OS national grid field number (NGFR): 2 letters and 8 digits in 2 blocks
 * of 4, such as ST 6789 6789
 */
const NATIONAL_GRID_FIELD_NUMBER_PATTERN = new RegExp(
  `^${GRID_SQUARE_LETTERS}${DIGIT_BLOCKS}$`
)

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
