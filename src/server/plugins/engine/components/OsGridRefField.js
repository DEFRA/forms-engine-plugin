import { EN_GB } from '~/src/server/constants.js'
import { LocationFieldBase } from '~/src/server/plugins/engine/components/LocationFieldBase.js'
import { getMapLayers } from '~/src/server/plugins/engine/components/LocationFieldHelpers.js'
import { createLowerFirstExpression } from '~/src/server/plugins/engine/components/helpers/index.js'
import { t } from '~/src/server/plugins/engine/i18n/index.js'

/** Translation key for the message shown when the value has the wrong format */
const PATTERN_MESSAGE_KEY = 'components.osGridRefField.pattern'

/** Translation key for the message shown when the value is missing */
const REQUIRED_MESSAGE_KEY = 'components.osGridRefField.required'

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

/** Two blocks of 3 digits, with an optional space between them */
const THREE_DIGIT_BLOCKS = String.raw`([0-9]{3})\s?([0-9]{3})`

/** Two blocks of 4 digits, with an optional space between them */
const FOUR_DIGIT_BLOCKS = String.raw`([0-9]{4})\s?([0-9]{4})`

/** Two blocks of 5 digits, with an optional space between them */
const FIVE_DIGIT_BLOCKS = String.raw`([0-9]{5})\s?([0-9]{5})`

/** The digits of a 6, 8 or 10 figure grid reference */
const DIGIT_BLOCKS = `(${[THREE_DIGIT_BLOCKS, FOUR_DIGIT_BLOCKS, FIVE_DIGIT_BLOCKS].join('|')})`

/**
 * OS national grid reference (NGR): 2 letters, then 6, 8 or 10 digits in 2
 * equal blocks, such as ST 678 678, ST 6789 6789 or SO 12345 12345, with
 * optional spaces between each block
 */
const OS_GRID_REF_PATTERN = new RegExp(
  String.raw`^${GRID_SQUARE_LETTERS}\s?${DIGIT_BLOCKS}$`
)

export class OsGridRefField extends LocationFieldBase {
  /** @type {OsGridRefFieldComponent['options']} */
  // @ts-expect-error TS2729: the base constructor has already set it
  options = this.options

  /**
   * @param {RenderContext} context
   */
  getViewModel(context) {
    const { translator = this.model.createTranslator() } = context

    const viewModel = super.getViewModel(context)

    Object.assign(viewModel, {
      lang: translator.language,
      mapLayers: getMapLayers(this)
    })

    return viewModel
  }

  /**
   * @protected
   * @param {Translator | undefined} translator
   */
  getValidationConfig(translator) {
    return {
      pattern: OS_GRID_REF_PATTERN,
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
 * @import { OsGridRefFieldComponent } from '@defra/forms-model'
 * @import { RenderContext } from '~/src/server/plugins/engine/components/types.js'
 * @import { Translator } from '~/src/server/plugins/engine/types/index.js'
 * @import { ErrorMessageTemplateList } from '~/src/server/plugins/engine/types.js'
 */
