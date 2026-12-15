import { Engine as CatboxMemory } from '@hapi/catbox-memory'
import { Engine as CatboxRedis } from '@hapi/catbox-redis'
import hapi from '@hapi/hapi'
import inert from '@hapi/inert'
import Wreck from '@hapi/wreck'
import blipp from 'blipp'
import { ProxyAgent } from 'proxy-agent'

import { config } from '~/src/config/index.js'
import { requestLogger } from '~/src/server/common/helpers/logging/request-logger.js'
import { requestTracing } from '~/src/server/common/helpers/logging/request-tracing.js'
import { buildRedisClient } from '~/src/server/common/helpers/redis-client.js'
import { configureCrumbPlugin } from '~/src/server/plugins/crumb.js'
import { configureEnginePlugin } from '~/src/server/plugins/engine/configureEnginePlugin.js'
import pluginErrorPages from '~/src/server/plugins/errorPages.js'
import { plugin as pluginViews } from '~/src/server/plugins/nunjucks/index.js'
import pluginPulse from '~/src/server/plugins/pulse.js'
import pluginSession from '~/src/server/plugins/session.js'
import { dummyApiRoutes, publicRoutes } from '~/src/server/routes/index.js'
import { prepareSecureContext } from '~/src/server/secure-context.js'

const proxyAgent = new ProxyAgent()

Wreck.agents = {
  https: proxyAgent,
  http: proxyAgent,
  httpsAllowUnauthorized: proxyAgent
}

/**
 * @returns {ServerOptions}
 */
const serverOptions = () => {
  /** @type {ServerOptions} */
  const options = {
    debug: { request: [`${config.get('isDevelopment')}`] },
    port: config.get('port'),
    router: {
      stripTrailingSlash: true
    },
    routes: {
      validate: {
        options: {
          abortEarly: false
        }
      },
      security: {
        hsts: {
          maxAge: 31536000,
          includeSubDomains: true,
          preload: false
        },
        xss: 'enabled',
        noSniff: true,
        xframe: true
      }
    },
    cache: [
      {
        name: 'session',
        engine: config.get('isTest')
          ? new CatboxMemory()
          : new CatboxRedis({
              client: buildRedisClient()
            })
      }
    ]
  }

  return options
}

/**
 * @param {RouteConfig} [routeConfig]
 */
export async function createServer(routeConfig) {
  const server = hapi.server(serverOptions())

  await server.register(requestLogger)

  if (config.get('isProduction')) {
    prepareSecureContext(server)
  }

  const cacheService = routeConfig?.cacheServiceCreator
    ? routeConfig.cacheServiceCreator(server)
    : undefined
  const pluginCrumb = configureCrumbPlugin(routeConfig)
  const pluginEngine = await configureEnginePlugin(routeConfig, cacheService)

  await server.register(pluginSession)
  await server.register(pluginPulse)
  await server.register(inert)
  await server.register(pluginCrumb)
  await server.register(pluginEngine)

  server.ext(
    'onPreResponse',
    (/** @type {Request} */ request, /** @type {ResponseToolkit} */ h) => {
      const { response } = request

      if ('isBoom' in response) {
        return h.continue
      }

      // Prevent search engine indexing
      response.header('x-robots-tag', 'noindex, nofollow')

      // Disable cache to ensure back/foward navigation updates progress
      if (
        !request.path.startsWith('/javascripts/') &&
        !request.path.startsWith('/stylesheets/') &&
        !request.path.startsWith('/assets/')
      ) {
        response.header('cache-control', 'no-store')
      }

      return h.continue
    }
  )

  await server.register(pluginViews)

  await server.register({
    plugin: {
      name: 'router',
      register: (routerServer) => {
        routerServer.route(publicRoutes)
        routerServer.route(/** @type {ServerRoute[]} */ (dummyApiRoutes))
      }
    }
  })

  await server.register(pluginErrorPages)

  if (config.get('cdpEnvironment') === 'local') {
    await server.register(blipp)
  }

  await server.register(requestTracing)

  return server
}

/**
 * @import { Request, ResponseToolkit, ServerOptions, ServerRoute } from '@hapi/hapi'
 * @import { RouteConfig } from '~/src/server/types.js'
 */
