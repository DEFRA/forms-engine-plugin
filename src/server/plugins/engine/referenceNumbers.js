import { randomBytes } from 'node:crypto'

import {
  RegExpMatcher,
  englishDataset,
  englishRecommendedTransformers
} from 'obscenity'

export const DEFAULT_REFERENCE_NUMBER = 'XXX-XXX-XXX'

/** Number of random segments when a prefix takes the place of the first segment */
const SEGMENT_COUNT_WITH_PREFIX = 2

/** Number of random segments when there is no prefix */
const SEGMENT_COUNT_WITHOUT_PREFIX = 3

/**
 * To prevent confusion to users reading the reference number, ambiguous letters and numbers are removed.
 * @param {number[]} strCodes - array of binary input values
 */
export function convertToDecAlpha(strCodes) {
  const validChars = 'ABCDEFHJKLMNPRSTUVWXYZ23456789'
  const strLen = validChars.length
  const outArray = /** @type {string[]} */ ([])

  strCodes.forEach((code) => {
    const pos = (code / 256) * strLen
    outArray.push(validChars.charAt(pos))
  })

  return outArray.join('')
}

/**
 * Generates a reference number in the format of `XXX-XXX-XXX`, or `PREFIX-XXX-XXX` if a prefix is provided.
 * Provides no guarantee on uniqueness.
 * To prevent confusion to users reading the reference number, ambiguous letters and numbers are removed
 * (see https://gunkies.org/wiki/DEC_alphabet )
 * @param {string} [prefix]
 */
export function generateUniqueReference(prefix) {
  const segmentLength = 3
  const segmentCount = prefix
    ? SEGMENT_COUNT_WITH_PREFIX
    : SEGMENT_COUNT_WITHOUT_PREFIX
  prefix = prefix ? `${prefix}-` : ''

  const profanityMatcher = new RegExpMatcher({
    ...englishDataset.build(),
    ...englishRecommendedTransformers
  })

  let referenceNumber

  do {
    const segments = Array.from({ length: segmentCount }, () =>
      convertToDecAlpha([...randomBytes(segmentLength)]).slice(
        0,
        segmentLength * 2
      )
    )

    referenceNumber = `${prefix}${segments.join('-')}`.toUpperCase()
  } while (profanityMatcher.hasMatch(referenceNumber.replaceAll('-', '')))

  return referenceNumber
}
