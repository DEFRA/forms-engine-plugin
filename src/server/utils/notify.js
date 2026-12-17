import { token } from '@hapi/jwt'

import { config } from '~/src/config/index.js'
import { postJson } from '~/src/server/services/httpService.js'

/** Number of characters in a UUID */
const UUID_LENGTH = 36

/** Characters from the end of the API key to the end of the service ID: a hyphen and the API key ID */
const SERVICE_ID_END_OFFSET = UUID_LENGTH + 1

/** Characters from the end of the API key to the start of the service ID */
const SERVICE_ID_START_OFFSET = SERVICE_ID_END_OFFSET + UUID_LENGTH

const notifyAPIKey = config.get('notifyAPIKey')

// Extract the two uuids from the notifyApiKey
// See https://github.com/alphagov/notifications-node-client/blob/main/client/api_client.js#L17
// Needed until `https://github.com/alphagov/notifications-node-client/pull/200` is published
/** @type {string} */
const apiKeyId = notifyAPIKey.substring(
  notifyAPIKey.length - UUID_LENGTH,
  notifyAPIKey.length
)
/** @type {string} */
const serviceId = notifyAPIKey.substring(
  notifyAPIKey.length - SERVICE_ID_START_OFFSET,
  notifyAPIKey.length - SERVICE_ID_END_OFFSET
)

/**
 * @typedef {{
 *   templateId: string
 *   emailAddress: string
 *   personalisation: { subject: string; body: string }
 * }} SendNotificationArgs
 */

/**
 * @param {string} iss
 * @param {string} secret
 */
function createToken(iss, secret) {
  const iat = Math.round(Date.now() / 1000)

  return token.generate({ iss, iat }, secret, {
    header: { typ: 'JWT', alg: 'HS256' }
  })
}

/**
 * @param {SendNotificationArgs} args
 */
export async function sendNotification(args) {
  const { templateId, emailAddress, personalisation } = args

  return postJson(
    'https://api.notifications.service.gov.uk/v2/notifications/email',
    {
      payload: {
        template_id: templateId,
        email_address: emailAddress,
        personalisation
      },
      headers: {
        Authorization: 'Bearer ' + createToken(serviceId, apiKeyId)
      }
    }
  )
}
