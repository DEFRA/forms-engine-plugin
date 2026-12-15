import { parse, startOfToday } from 'date-fns'

/** Smallest year with four digits */
const MIN_FOUR_DIGIT_YEAR = 1000

/** Largest year with four digits */
const MAX_FOUR_DIGIT_YEAR = 9999

/**
 * This function is just a wrapper for startOfToday() but, since it's in a separate file, allows
 * the function to be easily mocked for unit testing.
 * @returns {Date}
 */
export function todayAsDateOnly() {
  return startOfToday()
}

/**
 * Wrapper for date-fns parse() method to ensure the year is 4-digits. It seems parse() allows a non-4-digit year
 * despite the format mask enforcing it.
 * @param {DatePartsState | MonthYearState} dateObj
 * @param {string} dateStr
 * @param {string} formatStr
 * @param {Date} referenceDate
 */
export function parseStrictDate(dateObj, dateStr, formatStr, referenceDate) {
  if (
    !dateObj.year ||
    dateObj.year < MIN_FOUR_DIGIT_YEAR ||
    dateObj.year > MAX_FOUR_DIGIT_YEAR
  ) {
    return Number.NaN
  }

  return parse(dateStr, formatStr, referenceDate)
}

/**
 * @import { DatePartsState, MonthYearState } from '~/src/server/plugins/engine/components/types.js'
 */
