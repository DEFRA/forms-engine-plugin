import fs from 'fs'
import { createRequire } from 'module'
import path from 'path'
import { fileURLToPath } from 'url'

import { ComponentType } from '@defra/forms-model'
import ts from 'typescript'

import { fixtures } from './component-preview-fixtures.js'
import {
  createFixtureComponent,
  writePreviewPartial
} from './generate-component-previews.js'
import { writePagePreviewPartial } from './generate-page-previews.js'
import { pageFixtures } from './page-preview-fixtures.js'

import {
  CUSTOM_VALIDATION_MESSAGES_SUPPORTED,
  CUSTOM_VALIDATION_MESSAGE_SUPPORTED
} from '~/src/server/plugins/engine/components/customValidationMessageSupport.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const formsModelTypesDir = path.resolve(
  __dirname,
  '../node_modules/@defra/forms-model/dist/types'
)
const componentsOutputDir = path.resolve(
  __dirname,
  '../docs/features/components'
)
const pagesOutputDir = path.resolve(__dirname, '../docs/features/pages')

const metadata = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, 'component-metadata.json'), 'utf-8')
)

/** @type {Record<string, string>} */
const ACRONYMS = { Uk: 'UK', Os: 'OS', Html: 'HTML' }

const DEMO_FORM_URL =
  'https://submit-form-to-defra.service.gov.uk/form/register-a-unicorn'

const joiMajorVersion = createRequire(import.meta.url)(
  'joi/package.json'
).version.split('.')[0]

const JOI_ERRORS_URL = `https://joi.dev/api/${joiMajorVersion}.x.x#list-of-errors`

/** @type {Record<string, string[]>} */
const CUSTOM_VALIDATION_OPTIONS_SUPPORTED = {
  customValidationMessage: CUSTOM_VALIDATION_MESSAGE_SUPPORTED,
  customValidationMessages: CUSTOM_VALIDATION_MESSAGES_SUPPORTED
}

/**
 * Tells if a component uses an option. Each custom validation option is
 * shown only on the components that use it, because the forms-model types
 * also declare these options on components that ignore them.
 * @param {string} componentName
 * @param {string} optionName
 */
export function usesOption(componentName, optionName) {
  const supported = CUSTOM_VALIDATION_OPTIONS_SUPPORTED[optionName]
  return !supported || supported.includes(componentName)
}

/**
 * Returns the Joi types of the fields that a fixture component validates,
 * for example `['string']`. A date field gives the type of its parts.
 * @param {import('./component-preview-fixtures.js').Fixture} fixture
 * @returns {string[]}
 */
export function getJoiTypes(fixture) {
  const render = 'variants' in fixture ? fixture.variants[0] : fixture
  const component = createFixtureComponent(render)
  const { type, keys } = component.formSchema.describe()

  const types = keys ? Object.values(keys).map((key) => key.type) : [type]
  return [...new Set(types)].filter((joiType) => typeof joiType === 'string')
}

/**
 * Escapes text for a Markdown table cell. The backslashes are escaped first,
 * so that the escape of a pipe cannot be undone by a backslash in the text.
 * @param {string} text
 */
export function escapeTableCell(text) {
  return text.replace(/\\/g, '\\\\').replace(/\|/g, '\\|')
}

/**
 * Returns the error codes that a schema constraint gives, for example
 * `string.max` for `max` on a Joi `string` schema.
 * @param {string} constraintName
 * @param {string[]} joiTypes
 * @returns {string[]}
 */
export function getConstraintErrorCodes(constraintName, joiTypes) {
  return joiTypes.flatMap(
    (type) =>
      metadata.schemaConstraintErrorCodes?.[type]?.[constraintName] ?? []
  )
}

/**
 * Builds the schema constraints section of a component page. When the
 * component uses `customValidationMessages`, the table also gives the error
 * code of each constraint, so that a reader can find the key to override.
 * @param {PropEntry[]} schema
 * @param {string[]} joiTypes - empty when the component ignores `customValidationMessages`
 * @returns {string[]}
 */
export function buildSchemaConstraintsSection(schema, joiTypes) {
  const showCodes = joiTypes.length > 0
  const lines = [`## Schema constraints`, ``]

  if (showCodes) {
    lines.push(`| Property | Type | Error code | Description |`)
    lines.push(`|----------|------|------------|-------------|`)
  } else {
    lines.push(`| Property | Type | Description |`)
    lines.push(`|----------|------|-------------|`)
  }

  for (const prop of schema) {
    const desc = metadata.properties[prop.name] ?? ''
    const type = `\`${escapeTableCell(prop.type)}\``

    if (showCodes) {
      const codes = getConstraintErrorCodes(prop.name, joiTypes)
        .map((code) => `\`${code}\``)
        .join(', ')
      lines.push(`| \`${prop.name}\` | ${type} | ${codes} | ${desc} |`)
    } else {
      lines.push(`| \`${prop.name}\` | ${type} | ${desc} |`)
    }
  }

  lines.push(``)
  return lines
}

/**
 * Builds the custom validation messages section of a component page. The
 * section names the Joi types of the component, so that a reader can find
 * the error codes in the Joi docs. It also lists the codes that the engine
 * gives in addition to the Joi codes.
 * @param {string} componentName
 * @param {string[]} joiTypes
 * @returns {string[]}
 */
export function buildCustomValidationMessagesSection(componentName, joiTypes) {
  const typeNames = joiTypes.map((type) => `\`${type}\``).join(' and ')
  const codes = [...joiTypes, 'any'].map((type) => `\`${type}.*\``)

  /** @type {{ code: string, description: string }[]} */
  const engineCodes =
    metadata.customValidationMessageCodes?.[componentName] ?? []

  const lines = [
    `## Custom validation messages`,
    ``,
    `The keys of \`customValidationMessages\` are Joi error codes. This component uses a Joi ${typeNames} schema, so the ${codes.join(' and ')} codes in the [Joi list of errors](${JOI_ERRORS_URL}) apply, for example \`any.required\`.`,
    ``
  ]

  if (engineCodes.length > 0) {
    lines.push(`The engine also gives these codes:`, ``)
    lines.push(`| Code | Description |`)
    lines.push(`|------|-------------|`)
    for (const { code, description } of engineCodes) {
      lines.push(`| \`${code}\` | ${description} |`)
    }
    lines.push(``)
  }

  return lines
}

/**
 * Build a JS notice for Level 1 or Level 2 components.
 * jsNotice is a plain HTML/JSX string or array of strings; each is wrapped in a govuk-body
 * paragraph and emitted as-is (no conversion). Level 1 renders a GOV.UK notification banner
 * (JSX); Level 2 emits the paragraphs directly as HTML.
 * @param {1|2} jsLevel
 * @param {string | string[]} jsNotice - Plain HTML/JSX string(s). Use <a className="govuk-link"> for links.
 * @returns {string}
 */
export function buildJsNotice(jsLevel, jsNotice) {
  if (typeof jsNotice === 'string') jsNotice = [jsNotice]

  const toP = (/** @type {string} */ s) => `<p className="govuk-body">${s}</p>`

  const noticeParagraphs = jsNotice.map(toP)
  const demoLink = `<p className="govuk-body">To see the full experience, <a className="govuk-link" href="${DEMO_FORM_URL}">view our demo form</a> which includes most components.</p>`

  if (jsLevel === 1) {
    return [
      `<div className="govuk-notification-banner app-no-prose" role="region" aria-labelledby="govuk-notification-banner-title" data-module="govuk-notification-banner">`,
      `  <div className="govuk-notification-banner__header">`,
      `    <h2 className="govuk-notification-banner__title" id="govuk-notification-banner-title">Warning</h2>`,
      `  </div>`,
      `  <div className="govuk-notification-banner__content">`,
      `    <h3 className="govuk-notification-banner__heading">Requires client-side JavaScript</h3>`,
      `    <p className="govuk-body">This component cannot be previewed here — it requires Ordnance Survey API credentials and a running map service that aren't available in the documentation environment.</p>`,
      ...noticeParagraphs,
      demoLink,
      `  </div>`,
      `</div>`
    ].join('\n')
  }

  return [...noticeParagraphs, demoLink].join('\n\n')
}

/**
 * @param {string} str
 * @returns {string}
 */
export function toKebabCase(str) {
  return str.replace(
    /([A-Z])/g,
    (match, letter, offset) => (offset > 0 ? '-' : '') + letter.toLowerCase()
  )
}

/**
 * @param {string} name
 * @returns {string}
 */
export function toLabel(name) {
  const words = name
    .replace(/([A-Z])/g, ' $1')
    .trim()
    .split(' ')
  return words.map((w) => ACRONYMS[w] ?? w).join(' ')
}

const UNIVERSAL = new Set(['type', 'name', 'title', 'id', 'options', 'schema'])

/**
 * Type strings from `.d.ts` files are verbose and use internal model names
 * that mean nothing in user-facing docs. This function cleans them up:
 * `string | undefined` becomes `string`, inline `{ ... }` shapes become
 * `object`, and internal list types like `ListTypeContent` become `string`.
 * Array notation is preserved, e.g. `ComponentDef[] | undefined` → `ComponentDef[]`.
 * @param {string} rawType
 * @returns {string}
 */
export function simplifyType(rawType) {
  if (!rawType) return 'unknown'
  const t = rawType.replace(/\s+/g, ' ').trim()
  if (t.startsWith('{')) return 'object'
  if (t.includes('LanguageMessages')) return 'object'
  if (t.includes('ListTypeContent') || t.includes('ListTypeOption'))
    return 'string'
  const withoutUndefined = t.replace(/\s*\|\s*undefined/g, '').trim()
  if (withoutUndefined.endsWith('[]')) {
    return simplifyType(withoutUndefined.slice(0, -2)) + '[]'
  }
  return withoutUndefined
}

/**
 * Some component option types are written as inline object shapes, e.g.
 * `options: { required?: boolean; classes?: string }`. This reads those
 * inline shapes and returns each property as a plain `{ name, type, optional }`
 * object that can be rendered as a table row.
 * @param {TSTypeNode} typeNode
 * @param {TSSourceFile} sourceFile
 * @returns {{name: string, type: string, optional: boolean}[]}
 */
function extractTypeLiteralProps(typeNode, sourceFile) {
  /** @type {PropEntry[]} */
  const props = []
  if (!ts.isTypeLiteralNode(typeNode)) return props
  for (const member of typeNode.members) {
    if (!ts.isPropertySignature(member)) continue
    const name = member.name.getText(sourceFile)
    const optional = !!member.questionToken
    const rawType = member.type ? member.type.getText(sourceFile) : 'unknown'
    props.push({ name, optional, type: simplifyType(rawType) })
  }
  return props
}

/**
 * Component options in forms-model are built up in layers. A date field's options type
 * might be `DateFieldBase['options'] & { condition?: string }`, where `DateFieldBase['options']`
 * itself resolves to `FormFieldBase['options'] & { maxDaysInPast?: number; maxDaysInFuture?: number }`.
 * Simply reading the type string gives us nothing useful — we need to follow each reference
 * and intersection until we reach the actual properties. This function does that recursively,
 * returning a flat list of every property the user can set.
 * @param {TSTypeNode} typeNode
 * @param {TSSourceFile} sourceFile
 * @param {Record<string, TSInterfaceDeclaration>} allInterfaces
 * @param {string} accessKey - The property key being resolved, e.g. `'options'` or `'schema'`
 * @param {number} [depth]
 * @returns {{name: string, type: string, optional: boolean}[]}
 */
function collectProps(
  typeNode,
  sourceFile,
  allInterfaces,
  accessKey,
  depth = 0
) {
  if (depth > 6) return []
  const props = []

  if (ts.isIntersectionTypeNode(typeNode)) {
    for (const member of typeNode.types) {
      props.push(
        ...collectProps(member, sourceFile, allInterfaces, accessKey, depth)
      )
    }
  } else if (ts.isTypeLiteralNode(typeNode)) {
    props.push(...extractTypeLiteralProps(typeNode, sourceFile))
  } else if (ts.isIndexedAccessTypeNode(typeNode)) {
    // Resolve SomeInterface['accessKey'] by looking up the interface
    const { objectType, indexType } = typeNode
    if (ts.isTypeReferenceNode(objectType) && ts.isLiteralTypeNode(indexType)) {
      const ifaceName = objectType.typeName.getText(sourceFile)
      const key = indexType.literal.getText(sourceFile).replace(/['"]/g, '')
      const iface = allInterfaces[ifaceName]
      if (iface && key === accessKey) {
        for (const member of iface.members) {
          if (
            ts.isPropertySignature(member) &&
            member.name.getText(sourceFile) === accessKey &&
            member.type
          ) {
            props.push(
              ...collectProps(
                member.type,
                sourceFile,
                allInterfaces,
                accessKey,
                depth + 1
              )
            )
          }
        }
      }
    }
  }

  return props
}

/**
 * TypeScript interfaces only list their own directly-declared members, not the ones
 * they inherit. `RadiosFieldComponent extends ListFieldBase`, so iterating its members
 * directly would miss `list: string` which lives on `ListFieldBase`. This function
 * walks the full `extends` chain and merges everything into a single map, with
 * the most-derived declaration winning when the same property appears at multiple levels.
 * @param {TSInterfaceDeclaration} iface
 * @param {Record<string, TSInterfaceDeclaration>} allInterfaces
 * @param {TSSourceFile} sourceFile
 * @returns {Map<string, TSPropertySignature>}
 */
function resolveInterfaceMembers(iface, allInterfaces, sourceFile) {
  // Base members first so derived declarations overwrite them
  const members = new Map()

  for (const clause of iface.heritageClauses ?? []) {
    for (const type of clause.types) {
      const baseName = type.expression.getText(sourceFile)
      const baseIface = allInterfaces[baseName]
      if (baseIface) {
        for (const [name, member] of resolveInterfaceMembers(
          baseIface,
          allInterfaces,
          sourceFile
        )) {
          members.set(name, member)
        }
      }
    }
  }

  for (const member of iface.members) {
    if (ts.isPropertySignature(member)) {
      members.set(member.name.getText(sourceFile), member)
    }
  }

  return members
}

/**
 * @param {string} dtsPath
 * @returns {{ sourceFile: TSSourceFile, allInterfaces: Record<string, TSInterfaceDeclaration> }}
 */
function parseSourceFile(dtsPath) {
  const content = fs.readFileSync(dtsPath, 'utf-8')
  const sourceFile = ts.createSourceFile(
    dtsPath,
    content,
    ts.ScriptTarget.Latest,
    true
  )
  /** @type {Record<string, TSInterfaceDeclaration>} */
  const allInterfaces = {}
  ts.forEachChild(sourceFile, (node) => {
    if (ts.isInterfaceDeclaration(node)) allInterfaces[node.name.text] = node
  })
  return { sourceFile, allInterfaces }
}

/**
 * Reads every exported component interface from the forms-model types file and
 * extracts the information needed to generate each component's doc page: the
 * configurable options (the `options` sub-object properties), any schema
 * constraints (the `schema` sub-object properties), and any other top-level
 * properties specific to that component (e.g. `list` for selection components,
 * `hint` and `shortDescription` for all field types).
 * @param {string} dtsPath
 * @returns {Record<string, ComponentData>}
 */
function parseComponentInterfaces(dtsPath) {
  const { sourceFile, allInterfaces } = parseSourceFile(dtsPath)

  /** @type {Record<string, ComponentData>} */
  const result = {}

  ts.forEachChild(sourceFile, (node) => {
    if (
      !ts.isInterfaceDeclaration(node) ||
      !node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    )
      return

    const name = node.name.text
    /** @type {PropEntry[]} */
    let rawOptions = []
    /** @type {PropEntry[]} */
    let schema = []
    /** @type {PropEntry[]} */
    const rawProps = []

    for (const [propName, member] of resolveInterfaceMembers(
      node,
      allInterfaces,
      sourceFile
    )) {
      if (propName === 'options' && member.type) {
        rawOptions = collectProps(
          member.type,
          sourceFile,
          allInterfaces,
          'options'
        )
      } else if (propName === 'schema' && member.type) {
        schema = collectProps(member.type, sourceFile, allInterfaces, 'schema')
      } else if (!UNIVERSAL.has(propName)) {
        const optional = !!member.questionToken
        const rawType = member.type
          ? member.type.getText(sourceFile)
          : 'unknown'
        rawProps.push({ name: propName, type: simplifyType(rawType), optional })
      }
    }

    // Props typed as `undefined` are explicitly excluded for this component (e.g.
    // `required?: undefined` on ContentFieldBase). Sort alphabetically for stable output.
    const options = rawOptions
      .filter((p) => p.type !== 'undefined')
      .sort((a, b) => a.name.localeCompare(b.name))

    const props = rawProps
      .filter((p) => p.type !== 'undefined')
      .sort((a, b) => a.name.localeCompare(b.name))

    result[name] = { options, schema, props }
  })

  return result
}

/**
 * Some page-level properties are typed as named interfaces rather than inline shapes.
 * For example, `PageRepeat` has `repeat: Repeat`, where `Repeat` is `{ options: RepeatOptions; schema: RepeatSchema }`.
 * Rather than showing a single opaque `repeat: Repeat` row, this function expands the
 * referenced interface into dotted paths — `repeat.options.name`, `repeat.schema.min` —
 * so the docs table shows the actual structure the user needs to write.
 * @param {TSInterfaceDeclaration} iface
 * @param {Record<string, TSInterfaceDeclaration>} allInterfaces
 * @param {TSSourceFile} sourceFile
 * @param {string} prefix - Dotted path accumulated so far, e.g. `'repeat.options'`
 * @param {number} [depth]
 * @returns {{name: string, type: string, optional: boolean}[]}
 */
function flattenInterface(iface, allInterfaces, sourceFile, prefix, depth = 0) {
  if (depth > 4) return []
  const props = []

  for (const member of iface.members) {
    if (!ts.isPropertySignature(member)) continue
    const propName = member.name.getText(sourceFile)
    const optional = !!member.questionToken
    const fullName = `${prefix}.${propName}`

    if (member.type && ts.isTypeReferenceNode(member.type)) {
      const refName = member.type.typeName.getText(sourceFile)
      if (allInterfaces[refName]) {
        props.push(
          ...flattenInterface(
            allInterfaces[refName],
            allInterfaces,
            sourceFile,
            fullName,
            depth + 1
          )
        )
        continue
      }
    }

    const rawType = member.type ? member.type.getText(sourceFile) : 'unknown'
    props.push({ name: fullName, type: simplifyType(rawType), optional })
  }

  return props
}

/**
 * The string used to reference a page controller in a form definition (`StartPageController`)
 * has a different name from the TypeScript interface that describes it (`PageStart`). The
 * only place that mapping exists is in the `ControllerType` enum. This function reads that
 * enum alongside the page interfaces to build the map automatically — so we never have to
 * maintain a hardcoded lookup table. It also reads the `ControllerPath` enum to determine
 * the canonical example path for page types whose path is constrained to a fixed value
 * (e.g. the start page must use `/start`).
 * @param {string} formDefinitionDtsPath
 * @param {string} pagesEnumsDtsPath
 * @returns {{ controllerMap: Record<string, string>, pathHints: Record<string, string> }}
 */
function parseControllerMap(formDefinitionDtsPath, pagesEnumsDtsPath) {
  // Collect both ControllerType and ControllerPath enum variant → string value maps
  const enumContent = fs.readFileSync(pagesEnumsDtsPath, 'utf-8')
  const enumSourceFile = ts.createSourceFile(
    pagesEnumsDtsPath,
    enumContent,
    ts.ScriptTarget.Latest,
    true
  )

  /** @type {Record<string, string>} */
  const controllerTypeValues = {}
  /** @type {Record<string, string>} */
  const controllerPathValues = {}
  ts.forEachChild(enumSourceFile, (node) => {
    if (!ts.isEnumDeclaration(node)) return
    const isType = node.name.text === 'ControllerType'
    const isPath = node.name.text === 'ControllerPath'
    if (!isType && !isPath) return
    for (const member of node.members) {
      if (!ts.isEnumMember(member) || !member.initializer) continue
      const variant = member.name.getText(enumSourceFile)
      const value = member.initializer
        .getText(enumSourceFile)
        .replace(/['"]/g, '')
      if (isType) controllerTypeValues[variant] = value
      else controllerPathValues[variant] = value
    }
  })

  // For each PageX interface, derive the controller key (from `controller` type) and
  // the canonical example path (from `path` type when it starts with ControllerPath.X)
  const defContent = fs.readFileSync(formDefinitionDtsPath, 'utf-8')
  const defSourceFile = ts.createSourceFile(
    formDefinitionDtsPath,
    defContent,
    ts.ScriptTarget.Latest,
    true
  )

  /** @type {Record<string, string>} */
  const controllerMap = {}
  /** @type {Record<string, string>} */
  const pathHints = {}
  ts.forEachChild(defSourceFile, (node) => {
    if (!ts.isInterfaceDeclaration(node)) return
    const interfaceName = node.name.text
    let controllerKey = null
    let pathHint = null
    for (const member of node.members) {
      if (!ts.isPropertySignature(member) || !member.type) continue
      const propName = member.name.getText(defSourceFile)
      const rawType = member.type.getText(defSourceFile)
      if (propName === 'controller') {
        const m = rawType.match(/^ControllerType\.(\w+)$/)
        if (m) controllerKey = controllerTypeValues[m[1]] ?? null
      }
      if (propName === 'path') {
        const m = rawType.match(/^ControllerPath\.(\w+)/)
        if (m) pathHint = controllerPathValues[m[1]] ?? null
      }
    }
    if (controllerKey) {
      controllerMap[controllerKey] = interfaceName
      if (pathHint) pathHints[controllerKey] = pathHint
    }
  })

  return { controllerMap, pathHints }
}

/**
 * Extracts the documented properties for each page type. For each controller key
 * (e.g. `RepeatPageController`), this finds the corresponding TypeScript interface,
 * collects all its properties including ones inherited from `PageBase`, drops any
 * explicitly typed as `undefined` (which means "not applicable to this page type"),
 * and expands any named sub-interfaces into dotted paths (e.g. `repeat.options.name`).
 * The result also carries the example path to use in the JSON snippet for each page type.
 * @param {string} dtsPath
 * @param {Record<string, string>} controllerMap
 * @param {Record<string, string>} pathHints
 * @returns {Record<string, { props: {name: string, type: string, optional: boolean}[], examplePath: string }>}
 */
function parsePageInterfaces(dtsPath, controllerMap, pathHints) {
  const { sourceFile, allInterfaces } = parseSourceFile(dtsPath)

  // Collect PageBase members once — merged into every page type below
  const pageBaseProps = []
  const pageBaseIface = allInterfaces['PageBase']
  if (pageBaseIface) {
    for (const member of pageBaseIface.members) {
      if (!ts.isPropertySignature(member)) continue
      const propName = member.name.getText(sourceFile)
      const optional = !!member.questionToken
      const rawType = member.type ? member.type.getText(sourceFile) : 'unknown'
      pageBaseProps.push({
        name: propName,
        type: simplifyType(rawType),
        optional
      })
    }
  }

  /** @type {Record<string, {props: PropEntry[], examplePath: string}>} */
  const result = {}

  for (const [controllerKey, interfaceName] of Object.entries(controllerMap)) {
    const iface = allInterfaces[interfaceName]
    if (!iface) {
      result[controllerKey] = {
        props: [],
        examplePath: pathHints[controllerKey] ?? '/page-path'
      }
      continue
    }

    const props = []

    for (const member of iface.members) {
      if (!ts.isPropertySignature(member)) continue
      const propName = member.name.getText(sourceFile)
      const optional = !!member.questionToken

      if (member.type && ts.isTypeReferenceNode(member.type)) {
        const refName = member.type.typeName.getText(sourceFile)
        if (allInterfaces[refName]) {
          props.push(
            ...flattenInterface(
              allInterfaces[refName],
              allInterfaces,
              sourceFile,
              propName,
              0
            )
          )
          continue
        }
      }

      const rawType = member.type ? member.type.getText(sourceFile) : 'unknown'
      props.push({
        name: propName,
        type: simplifyType(rawType),
        optional
      })
    }

    // Merge PageBase props for any name not already declared on this page type
    const seenNames = new Set(props.map((p) => p.name))
    for (const p of pageBaseProps) {
      if (!seenNames.has(p.name)) props.push(p)
    }

    // Props typed as `undefined` are explicitly excluded for this page type
    // (e.g. `section?: undefined` on PageSummary). Sort alphabetically.
    result[controllerKey] = {
      props: props
        .filter((p) => p.type !== 'undefined' && p.name !== 'next') // v2 engine derives routing from pages[] order and condition
        .sort((a, b) => a.name.localeCompare(b.name)),
      examplePath: pathHints[controllerKey] ?? '/page-path'
    }
  }

  return result
}

/**
 * Parse the ComponentType enum to get an ordered list of component names.
 * @param {string} enumsDtsPath
 * @returns {ComponentType[]}
 */
function parseComponentOrder(enumsDtsPath) {
  const content = fs.readFileSync(enumsDtsPath, 'utf-8')
  const sourceFile = ts.createSourceFile(
    enumsDtsPath,
    content,
    ts.ScriptTarget.Latest,
    true
  )
  /** @type {ComponentType[]} */
  const order = []

  ts.forEachChild(sourceFile, (node) => {
    if (!ts.isEnumDeclaration(node) || node.name.text !== 'ComponentType')
      return
    for (const member of node.members) {
      if (ts.isEnumMember(member) && member.initializer) {
        // getText() returns the raw source token including quotes, e.g. '"TextField"' — strip them to get 'TextField'
        const raw = member.initializer.getText(sourceFile).replace(/['"]/g, '')
        if (
          !Object.values(ComponentType).includes(
            /** @type {ComponentType} */ (raw)
          )
        ) {
          throw new Error(
            `Unexpected ComponentType value parsed from .d.ts: '${raw}'`
          )
        }
        order.push(/** @type {ComponentType} */ (raw))
      }
    }
  })

  return order
}

/**
 * Parse ContentComponentsDef and SelectionComponentsDef type aliases to derive categories.
 * Returns a map: componentName -> 'content' | 'selection'
 * @param {string} typesDtsPath
 * @returns {Record<string, string>}
 */
function parseCategories(typesDtsPath) {
  const content = fs.readFileSync(typesDtsPath, 'utf-8')
  const sourceFile = ts.createSourceFile(
    typesDtsPath,
    content,
    ts.ScriptTarget.Latest,
    true
  )

  /** @type {Record<string, string>} */
  const categories = {}

  /**
   * @param {TSTypeNode} typeNode
   * @returns {string[]}
   */
  function namesFromUnion(typeNode) {
    if (ts.isUnionTypeNode(typeNode)) {
      return typeNode.types.flatMap(namesFromUnion)
    }
    if (ts.isTypeReferenceNode(typeNode)) {
      return [typeNode.typeName.getText(sourceFile)]
    }
    return []
  }

  ts.forEachChild(sourceFile, (node) => {
    if (!ts.isTypeAliasDeclaration(node)) return
    const aliasName = node.name.text

    if (aliasName === 'ContentComponentsDef') {
      for (const name of namesFromUnion(node.type)) {
        categories[name.replace(/Component$/, '')] = 'content'
      }
    } else if (aliasName === 'SelectionComponentsDef') {
      for (const name of namesFromUnion(node.type)) {
        categories[name.replace(/Component$/, '')] = 'selection'
      }
    }
  })

  return categories
}

/**
 * @param {string} name
 * @param {Record<string, string>} parsedCategories
 * @returns {string}
 */
export function deriveCategory(name, parsedCategories) {
  return parsedCategories[name] ?? 'input'
}

/**
 * Return a placeholder value for a given type string.
 * Used to populate required fields in generated examples.
 * @param {string} type
 * @returns {unknown}
 */
export function placeholderForType(type) {
  if (type === 'number') return 0
  if (type === 'boolean') return true
  if (type === 'string') return ''
  if (type.endsWith('[]')) return []
  return {}
}

/**
 * Generate an example JSON for a component based on its structure.
 * Required options/schema fields are shown with placeholder values.
 * Optional fields are omitted — the tables below the example document them.
 * @param {string} componentName
 * @param {ComponentData} interfaceData
 * @returns {Record<string, unknown>}
 */
export function generateExample(componentName, interfaceData) {
  const { options = [], schema = [], props = [] } = interfaceData

  /** @type {Record<string, unknown>} */
  const example = {
    type: componentName,
    name: 'fieldName',
    title: 'Question title'
  }

  for (const prop of props) {
    example[prop.name] = placeholderForType(prop.type)
  }

  const requiredOptions = options.filter((p) => !p.optional)
  if (requiredOptions.length > 0) {
    example.options = Object.fromEntries(
      requiredOptions.map((p) => [p.name, placeholderForType(p.type)])
    )
  } else if (options.length > 0) {
    example.options = {}
  }

  const requiredSchema = schema.filter((p) => !p.optional)
  if (requiredSchema.length > 0) {
    example.schema = Object.fromEntries(
      requiredSchema.map((p) => [p.name, placeholderForType(p.type)])
    )
  } else if (schema.length > 0) {
    example.schema = {}
  }

  return example
}

/**
 * @param {string} componentName
 * @param {ComponentData} interfaceData
 * @param {number} sidebarPosition
 * @param {string|null} [previewSlug]
 * @param {import('./component-preview-fixtures.js').Fixture|null} [fixture]
 * @returns {string}
 */
export function generateComponentMd(
  componentName,
  interfaceData,
  sidebarPosition,
  previewSlug = null,
  fixture = null
) {
  const description = metadata.components[componentName] ?? ''
  const label = toLabel(componentName)
  const { options = [], schema = [], props = [] } = interfaceData

  const links = metadata.componentLinks?.[componentName] ?? []
  const secrets = metadata.componentSecrets?.[componentName] ?? []

  // leading '' ensures a blank line between frontmatter and the import
  // Level 1 components require client-side JavaScript to render and can't be statically previewed
  const hasPreviewFile = previewSlug && fixture?.jsLevel !== 1
  const previewImport = hasPreviewFile
    ? [``, `import Preview from './_previews/${previewSlug}.mdx'`]
    : []

  const lines = [
    `---`,
    `sidebar_label: "${label}"`,
    `sidebar_position: ${sidebarPosition}`,
    `---`,
    ...previewImport,
    ``,
    `# ${label}`,
    ``,
    description,
    ``
  ]

  for (const text of links) {
    lines.push(text, ``)
  }

  // Level 1: jsNotice only, no ## Preview heading — notice appears above ## JSON definition, static render not possible
  // Level 2: jsNotice + <Preview /> under ## Preview — hasPreviewFile is true
  // Level 3: <Preview /> only under ## Preview — no jsNotice, hasPreviewFile is true
  if (fixture?.jsLevel === 1) {
    lines.push(buildJsNotice(1, fixture.jsNotice ?? ''), ``)
  } else if (fixture) {
    lines.push(`## Preview`, ``)
    if (fixture.jsLevel === 2) {
      lines.push(buildJsNotice(fixture.jsLevel, fixture.jsNotice ?? ''), ``)
    }
    if (hasPreviewFile) {
      lines.push(`<Preview />`, ``)
    }
  }

  lines.push(
    `## JSON definition`,
    ``,
    '```json',
    JSON.stringify(generateExample(componentName, interfaceData), null, 2),
    '```',
    ``
  )

  if (props.length > 0) {
    lines.push(`## Properties`, ``)
    lines.push(`| Property | Type | Required | Description |`)
    lines.push(`|----------|------|----------|-------------|`)
    for (const prop of props) {
      const desc = metadata.properties[prop.name] ?? ''
      lines.push(
        `| \`${prop.name}\` | \`${escapeTableCell(prop.type)}\` | ${prop.optional ? 'No' : 'Yes'} | ${desc} |`
      )
    }
    lines.push(``)
  }

  const shownOptions = options.filter(({ name }) =>
    usesOption(componentName, name)
  )

  if (shownOptions.length > 0) {
    lines.push(`## Options`, ``)
    lines.push(`| Property | Type | Required | Description |`)
    lines.push(`|----------|------|----------|-------------|`)
    for (const prop of shownOptions) {
      const desc = metadata.properties[prop.name] ?? ''
      lines.push(
        `| \`${prop.name}\` | \`${escapeTableCell(prop.type)}\` | ${prop.optional ? 'No' : 'Yes'} | ${desc} |`
      )
    }
    lines.push(``)
  }

  const joiTypes =
    fixture &&
    shownOptions.some(({ name }) => name === 'customValidationMessages')
      ? getJoiTypes(fixture)
      : []

  if (schema.length > 0) {
    lines.push(...buildSchemaConstraintsSection(schema, joiTypes))
  }

  // The schema constraints come first, because they decide which error
  // codes a field can give
  if (joiTypes.length > 0) {
    lines.push(...buildCustomValidationMessagesSection(componentName, joiTypes))
  }

  if (secrets.length > 0) {
    lines.push(`## Required secrets`, ``)
    lines.push(
      `This component retrieves secrets at runtime via [\`getFormSecret\`](../code-based/custom-services.md#formsservice) on your \`formsService\`. Implement it to return the correct value from your secrets store — do not use environment variables or plugin options for per-form secrets.`,
      ``
    )
    lines.push(`| Secret name | Description |`)
    lines.push(`|---|---|`)
    for (const secret of secrets) {
      lines.push(`| \`${secret.name}\` | ${secret.description} |`)
    }
    lines.push(``)
  }

  return lines.join('\n')
}

/**
 * Set a value at a dotted path within an object, creating nested objects as needed.
 * @param {Record<string, unknown>} obj
 * @param {string} dotPath
 * @param {unknown} value
 */
export function setNestedValue(obj, dotPath, value) {
  const parts = dotPath.split('.')
  let current = obj
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i]
    if (!current[key] || typeof current[key] !== 'object') current[key] = {}
    current = /** @type {Record<string, unknown>} */ (current[key])
  }
  current[parts[parts.length - 1]] = value
}

/**
 * Derive the human-readable label for a controller key by stripping the
 * "Controller" suffix and formatting the remaining words.
 * e.g. "RepeatPageController" -> "Repeat Page"
 * @param {string} controllerKey
 * @returns {string}
 */
export function controllerLabel(controllerKey) {
  return toLabel(controllerKey.replace(/Controller$/, ''))
}

/**
 * Derive the kebab-case slug for a controller key.
 * e.g. "RepeatPageController" -> "repeat-page"
 * @param {string} controllerKey
 * @returns {string}
 */
export function controllerSlug(controllerKey) {
  return toKebabCase(controllerKey.replace(/Controller$/, ''))
}

/**
 * Generate a JSON example for a page type from its parsed unique properties.
 * @param {string} controllerKey
 * @param {Array<{name: string, type: string, optional: boolean}>} uniqueProps
 * @param {string} [examplePath]
 * @param {Array<object>|null} [exampleComponents]
 * @returns {Record<string, unknown>}
 */
export function generatePageExample(
  controllerKey,
  uniqueProps,
  examplePath = '/page-path',
  exampleComponents = null
) {
  const controllerValue =
    controllerKey === 'PageController' ? null : controllerKey
  const path = examplePath

  const example = /** @type {Record<string, unknown>} */ ({ path })
  if (controllerValue) example.controller = controllerValue
  example.title = 'Page title'

  // Skip props already set explicitly above so placeholders don't overwrite them
  const hardcoded = new Set(['path', 'title', 'controller'])
  for (const prop of uniqueProps.filter(
    (p) => !p.optional && !hardcoded.has(p.name)
  )) {
    setNestedValue(example, prop.name, placeholderForType(prop.type))
  }

  if (exampleComponents) example.components = exampleComponents

  return example
}

/**
 * @param {string} controllerKey
 * @param {Array<{name: string, type: string, optional: boolean}>} uniqueProps
 * @param {string} examplePath
 * @param {number} sidebarPosition
 * @param {string|null} [previewSlug]
 * @param {Array<object>|null} [exampleComponents]
 */
export function generatePageMd(
  controllerKey,
  uniqueProps,
  examplePath,
  sidebarPosition,
  previewSlug = null,
  exampleComponents = null
) {
  const description = metadata.pages[controllerKey]
  if (!description) return null

  const label = controllerLabel(controllerKey)
  const isDefault = controllerKey === 'PageController'
  const links = metadata.pageLinks?.[controllerKey] ?? []

  const previewImport = previewSlug
    ? [``, `import Preview from './_previews/${previewSlug}.mdx'`]
    : []

  const lines = [
    `---`,
    `sidebar_label: "${label}"`,
    `sidebar_position: ${sidebarPosition}`,
    `---`,
    ...previewImport,
    ``,
    `# ${label}`,
    ``,
    description,
    ``
  ]

  for (const text of links) {
    lines.push(text, ``)
  }

  if (isDefault) {
    lines.push(
      `**Controller value:** omit the \`controller\` property, or use \`"PageController"\``,
      ``
    )
  } else {
    lines.push(`**Controller value:** \`"${controllerKey}"\``, ``)
  }

  if (previewSlug) {
    lines.push(`## Preview`, ``, `<Preview />`, ``)
  }

  lines.push(
    `## JSON definition`,
    ``,
    '```json',
    JSON.stringify(
      generatePageExample(
        controllerKey,
        uniqueProps,
        examplePath,
        exampleComponents
      ),
      null,
      2
    ),
    '```',
    ``
  )

  if (uniqueProps.length > 0) {
    lines.push(`## Configuration`, ``)
    lines.push(`| Property | Type | Required | Description |`)
    lines.push(`|----------|------|----------|-------------|`)
    for (const prop of uniqueProps) {
      const desc = metadata.pageProperties?.[prop.name] ?? ''
      lines.push(
        `| \`${prop.name}\` | \`${escapeTableCell(prop.type)}\` | ${prop.optional ? 'No' : 'Yes'} | ${desc} |`
      )
    }
    lines.push(``)
  }

  return lines.join('\n')
}

/**
 * @param {string[]} componentNames
 * @param {Record<string, string>} categories
 * @returns {string}
 */
function generateComponentsIndex(componentNames, categories) {
  /** @type {Record<string, {label: string, items: {label: string, slug: string, description: string}[]}>} */
  const groups = {
    input: { label: 'Input fields', items: [] },
    selection: { label: 'Selection fields', items: [] },
    content: { label: 'Content components', items: [] }
  }

  for (const name of componentNames) {
    const category = categories[name] ?? 'input'
    const label = toLabel(name)
    const slug = toKebabCase(name)
    const description = metadata.components[name] ?? ''
    groups[category]?.items.push({ label, slug, description })
  }

  const lines = [
    `---`,
    `sidebar_position: 1`,
    `---`,
    ``,
    `# Components`,
    ``,
    `Built-in components available for use in your form definitions. Add a component to a page by specifying its \`type\` in the \`components\` array.`,
    ``
  ]

  lines.push(`## ${groups.input.label}`, ``)
  for (const item of groups.input.items) {
    lines.push(
      `- [**${item.label}**](./${item.slug}.mdx) — ${item.description}`
    )
  }
  lines.push(``)

  for (const key of ['selection', 'content']) {
    const group = groups[key]
    if (group.items.length === 0) continue
    lines.push(`## ${group.label}`, ``)
    for (const item of group.items) {
      lines.push(
        `- [**${item.label}**](./${item.slug}.mdx) — ${item.description}`
      )
    }
    lines.push(``)
  }

  return lines.join('\n')
}

function generatePagesIndex() {
  const lines = [
    `---`,
    `sidebar_position: 1`,
    `---`,
    ``,
    `# Page Types`,
    ``,
    `Built-in page controllers that define how a page behaves. Set the \`controller\` property on a page definition to use a specific page type.`,
    ``
  ]

  for (const [key, description] of Object.entries(metadata.pages)) {
    const label = controllerLabel(key)
    const slug = controllerSlug(key)
    lines.push(`- [**${label}**](./${slug}.mdx) — ${description}`)
  }

  lines.push(``)
  lines.push(`## Build your own page type`)
  lines.push(``)
  lines.push(
    `If none of the built-in page types meet your needs, you can write a custom page controller by extending \`QuestionPageController\` (for pages with form components) or \`PageController\` (for display-only pages). Custom controllers are registered via the \`controllers\` plugin option and referenced in your form definition by name.`
  )
  lines.push(``)
  lines.push(
    `See [Custom page controllers](../code-based/page-controllers.md) for a full guide.`
  )
  lines.push(``)
  return lines.join('\n')
}

function main() {
  const componentsDtsPath = path.join(
    formsModelTypesDir,
    'components/types.d.ts'
  )
  const enumsDtsPath = path.join(formsModelTypesDir, 'components/enums.d.ts')
  const formDefinitionDtsPath = path.join(
    formsModelTypesDir,
    'form/form-definition/types.d.ts'
  )
  const pagesEnumsDtsPath = path.join(formsModelTypesDir, 'pages/enums.d.ts')

  if (!fs.existsSync(componentsDtsPath)) {
    console.error(
      `Error: cannot find @defra/forms-model types at:\n  ${componentsDtsPath}\nIs the package installed?`
    )
    process.exit(1)
  }

  if (!fs.existsSync(enumsDtsPath)) {
    console.error(
      `Error: cannot find @defra/forms-model enums at:\n  ${enumsDtsPath}\nIs the package installed?`
    )
    process.exit(1)
  }

  if (!fs.existsSync(formDefinitionDtsPath)) {
    console.error(
      `Error: cannot find @defra/forms-model form-definition types at:\n  ${formDefinitionDtsPath}\nIs the package installed?`
    )
    process.exit(1)
  }

  if (!fs.existsSync(pagesEnumsDtsPath)) {
    console.error(
      `Error: cannot find @defra/forms-model pages enums at:\n  ${pagesEnumsDtsPath}\nIs the package installed?`
    )
    process.exit(1)
  }

  const previewsOutputDir = path.resolve(componentsOutputDir, '_previews')

  // Set up output directories
  if (fs.existsSync(componentsOutputDir)) {
    fs.rmSync(componentsOutputDir, { recursive: true, force: true })
  }
  fs.mkdirSync(componentsOutputDir, { recursive: true })
  fs.mkdirSync(previewsOutputDir, { recursive: true })

  if (fs.existsSync(pagesOutputDir)) {
    fs.rmSync(pagesOutputDir, { recursive: true, force: true })
  }
  fs.mkdirSync(pagesOutputDir, { recursive: true })
  const pagePreviewsDir = path.resolve(pagesOutputDir, '_previews')
  fs.mkdirSync(pagePreviewsDir, { recursive: true })

  // Parse sources
  const interfaces = parseComponentInterfaces(componentsDtsPath)
  const componentOrder = parseComponentOrder(enumsDtsPath)
  const parsedCategories = parseCategories(componentsDtsPath)
  const { controllerMap, pathHints } = parseControllerMap(
    formDefinitionDtsPath,
    pagesEnumsDtsPath
  )
  const pageInterfaces = parsePageInterfaces(
    formDefinitionDtsPath,
    controllerMap,
    pathHints
  )

  // Build full category map
  /** @type {Record<string, string>} */
  const categories = {}
  for (const name of componentOrder) {
    categories[name] = deriveCategory(name, parsedCategories)
  }

  // Generate component pages in enum order
  for (const [i, name] of componentOrder.entries()) {
    const interfaceData = interfaces[`${name}Component`] ??
      interfaces[name] ?? {
        options: [],
        schema: [],
        hasContent: false,
        hasList: false
      }

    if (
      !interfaces[`${name}Component`] &&
      !interfaces[name] &&
      categories[name] !== 'content'
    ) {
      console.warn(`Warning: no interface data found for ${name}`)
    }

    const slug = toKebabCase(name)
    const fixture = fixtures[name]
    const sidebarPosition = i + 1

    if (
      fixture &&
      (fixture.jsLevel === 1 || fixture.jsLevel === 2) &&
      !fixture.jsNotice
    ) {
      throw new Error(
        `Fixture for ${name} has jsLevel ${fixture.jsLevel} but no jsNotice`
      )
    }

    const content = generateComponentMd(
      name,
      interfaceData,
      sidebarPosition,
      fixture ? slug : null,
      fixture ?? null
    )
    fs.writeFileSync(path.join(componentsOutputDir, `${slug}.mdx`), content)

    if (!fixture) {
      console.warn(
        `Warning: no preview fixture for ${name} — add one to component-preview-fixtures.js`
      )
    } else if (fixture.jsLevel !== 1) {
      writePreviewPartial(previewsOutputDir, slug, fixture)
    }
  }

  // Generate components index
  fs.writeFileSync(
    path.join(componentsOutputDir, 'index.mdx'),
    generateComponentsIndex(componentOrder, categories)
  )

  // Generate page type pages
  for (const [i, key] of Object.keys(metadata.pages).entries()) {
    const slug = controllerSlug(key)
    if (pageInterfaces[key] === undefined) {
      console.warn(
        `Warning: no interface data found for page type ${key} — is it in the ControllerType enum?`
      )
    }
    const { props: uniqueProps = [], examplePath = '/page-path' } =
      pageInterfaces[key] ?? {}
    const fixture = pageFixtures[key]
    const sidebarPosition = i + 1
    const content = generatePageMd(
      key,
      uniqueProps,
      examplePath,
      sidebarPosition,
      fixture ? slug : null,
      fixture?.exampleComponents ?? null
    )
    if (content) {
      fs.writeFileSync(path.join(pagesOutputDir, `${slug}.mdx`), content)
    }
    if (fixture) {
      writePagePreviewPartial(pagePreviewsDir, slug, fixture)
    }
  }

  fs.writeFileSync(path.join(pagesOutputDir, 'index.mdx'), generatePagesIndex())

  console.log(
    `Generated ${componentOrder.length} component pages and ${Object.keys(metadata.pages).length} page type pages.`
  )
}

// Only run when executed directly, not when imported as a module
if (import.meta.url === `file://${process.argv[1]}`) {
  main()
  // The nunjucks environment starts a file watcher in development mode.
  // Force exit so the generation script doesn't hang as a background watcher.
  process.exit(0)
}

/**
 * @typedef {{ name: string, type: string, optional: boolean }} PropEntry
 * @typedef {{ options: PropEntry[], schema: PropEntry[], props: PropEntry[] }} ComponentData
 * @typedef {import('typescript').TypeNode} TSTypeNode
 * @typedef {import('typescript').SourceFile} TSSourceFile
 * @typedef {import('typescript').InterfaceDeclaration} TSInterfaceDeclaration
 * @typedef {import('typescript').PropertySignature} TSPropertySignature
 */
