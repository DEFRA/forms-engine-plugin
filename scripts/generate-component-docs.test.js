// @ts-nocheck

import { jest } from '@jest/globals'

// Prevent TypeScript from initialising its node system adapter (which uses
// the real fs) when we load the module under test in this environment.
jest.mock('typescript', () => ({
  SyntaxKind: { ExportKeyword: 93 },
  ScriptTarget: { Latest: 99 },
  createSourceFile: jest.fn(),
  forEachChild: jest.fn(),
  isInterfaceDeclaration: jest.fn(() => false),
  isEnumDeclaration: jest.fn(() => false),
  isTypeAliasDeclaration: jest.fn(() => false),
  isPropertySignature: jest.fn(() => false),
  isIntersectionTypeNode: jest.fn(() => false),
  isTypeLiteralNode: jest.fn(() => false),
  isIndexedAccessTypeNode: jest.fn(() => false),
  isTypeReferenceNode: jest.fn(() => false),
  isLiteralTypeNode: jest.fn(() => false),
  isEnumMember: jest.fn(() => false),
  isUnionTypeNode: jest.fn(() => false)
}))

jest.mock('./generate-component-previews.js', () => ({
  createFixtureComponent: jest.fn(),
  writePreviewPartial: jest.fn()
}))

jest.mock('./component-preview-fixtures.js', () => ({
  fixtures: {}
}))

jest.mock('./generate-page-previews.js', () => ({
  writePagePreviewPartial: jest.fn()
}))

jest.mock('./page-preview-fixtures.js', () => ({
  pageFixtures: {}
}))

// jest.mock factories are hoisted before variable declarations, so the
// component-metadata.json payload must be inlined rather than referenced.
jest.mock('fs', () => ({
  existsSync: jest.fn(),
  mkdirSync: jest.fn(),
  rmSync: jest.fn(),
  readdirSync: jest.fn(),
  readFileSync: jest.fn().mockImplementation((filePath) => {
    if (String(filePath ?? '').includes('component-metadata.json')) {
      return '{"components":{"TextField":"Single-line text input.","PaymentField":"Redirects the user to GOV.UK Pay."},"pages":{"PageController":"The default page type.","RepeatPageController":"Allows repeated answers.","SummaryPageController":"Summary page type."},"properties":{"rows":"Number of rows for the textarea."},"pageProperties":{"repeat.options.name":"Identifier for the repeatable section."},"schemaConstraintErrorCodes":{"string":{"max":["string.max"]},"number":{"precision":["number.precision","number.integer"]}},"customValidationMessageCodes":{"DatePartsField":[{"code":"date.min","description":"The date is too early."}]},"componentSecrets":{"PaymentField":[{"name":"payment-test-api-key","description":"GOV.UK Pay API key for test mode."},{"name":"payment-live-api-key","description":"GOV.UK Pay API key for live mode."}]}}'
    }
    return ''
  }),
  writeFileSync: jest.fn(),
  unlinkSync: jest.fn()
}))

import {
  buildCustomValidationMessagesSection,
  buildJsNotice,
  buildSchemaConstraintsSection,
  controllerLabel,
  controllerSlug,
  deriveCategory,
  escapeTableCell,
  generateComponentMd,
  generateExample,
  generatePageExample,
  generatePageMd,
  getConstraintErrorCodes,
  getJoiTypes,
  placeholderForType,
  setNestedValue,
  simplifyType,
  toKebabCase,
  toLabel,
  usesOption
} from './generate-component-docs.js'
import { createFixtureComponent } from './generate-component-previews.js'

describe('Component Documentation Generator', () => {
  describe('toKebabCase', () => {
    it('converts PascalCase to kebab-case', () => {
      expect(toKebabCase('TextField')).toBe('text-field')
    })

    it('handles multi-word PascalCase', () => {
      expect(toKebabCase('RepeatPageController')).toBe('repeat-page-controller')
    })

    it('leaves already-lowercase strings unchanged', () => {
      expect(toKebabCase('textfield')).toBe('textfield')
    })

    it('does not add leading hyphen for first character', () => {
      expect(toKebabCase('A')).toBe('a')
    })
  })

  describe('toLabel', () => {
    it('converts PascalCase to space-separated words', () => {
      expect(toLabel('TextField')).toBe('Text Field')
    })

    it('applies ACRONYMS substitutions', () => {
      expect(toLabel('UkAddressField')).toBe('UK Address Field')
      expect(toLabel('OsGridRefField')).toBe('OS Grid Ref Field')
      expect(toLabel('Html')).toBe('HTML')
    })

    it('handles controller keys with trailing word', () => {
      expect(toLabel('RepeatPage')).toBe('Repeat Page')
    })
  })

  describe('simplifyType', () => {
    it('returns "unknown" for falsy input', () => {
      expect(simplifyType('')).toBe('unknown')
      expect(simplifyType(null)).toBe('unknown')
      expect(simplifyType(undefined)).toBe('unknown')
    })

    it('returns "object" for object type literals', () => {
      expect(simplifyType('{ foo: string }')).toBe('object')
    })

    it('returns "object" for LanguageMessages references', () => {
      expect(simplifyType('LanguageMessages')).toBe('object')
    })

    it('returns "string" for ListTypeContent and ListTypeOption', () => {
      expect(simplifyType('ListTypeContent')).toBe('string')
      expect(simplifyType('ListTypeOption')).toBe('string')
    })

    it('strips | undefined from union types', () => {
      expect(simplifyType('string | undefined')).toBe('string')
      expect(simplifyType('number | undefined')).toBe('number')
    })

    it('handles array types recursively', () => {
      expect(simplifyType('string[]')).toBe('string[]')
      expect(simplifyType('string | undefined[]')).toBe('string[]')
    })

    it('normalizes extra whitespace', () => {
      expect(simplifyType('  string  ')).toBe('string')
    })
  })

  describe('placeholderForType', () => {
    it('returns 0 for number', () => {
      expect(placeholderForType('number')).toBe(0)
    })

    it('returns true for boolean', () => {
      expect(placeholderForType('boolean')).toBe(true)
    })

    it('returns empty string for string', () => {
      expect(placeholderForType('string')).toBe('')
    })

    it('returns empty array for array types', () => {
      expect(placeholderForType('string[]')).toEqual([])
      expect(placeholderForType('number[]')).toEqual([])
    })

    it('returns empty object for object or unknown types', () => {
      expect(placeholderForType('object')).toEqual({})
      expect(placeholderForType('SomeType')).toEqual({})
    })
  })

  describe('setNestedValue', () => {
    it('sets a top-level key', () => {
      const obj = {}
      setNestedValue(obj, 'foo', 42)
      expect(obj).toEqual({ foo: 42 })
    })

    it('sets a deeply nested key, creating intermediate objects', () => {
      const obj = {}
      setNestedValue(obj, 'a.b.c', 'value')
      expect(obj).toEqual({ a: { b: { c: 'value' } } })
    })

    it('overwrites an existing value at a path', () => {
      const obj = { a: { b: 'old' } }
      setNestedValue(obj, 'a.b', 'new')
      expect(obj.a.b).toBe('new')
    })

    it('replaces a non-object intermediate value with an object', () => {
      const obj = { a: 'string' }
      setNestedValue(obj, 'a.b', 1)
      expect(obj).toEqual({ a: { b: 1 } })
    })
  })

  describe('generateExample', () => {
    it('includes type, name, and title for a basic component', () => {
      const result = generateExample('TextField', {
        options: [],
        schema: [],
        props: []
      })
      expect(result).toMatchObject({
        type: 'TextField',
        name: 'fieldName',
        title: 'Question title'
      })
    })

    it('includes empty options object when optional options exist', () => {
      const result = generateExample('TextField', {
        options: [{ name: 'rows', optional: true, type: 'number' }],
        schema: [],
        props: []
      })
      expect(result.options).toEqual({})
    })

    it('includes required options with placeholder values', () => {
      const result = generateExample('TextField', {
        options: [
          { name: 'rows', optional: false, type: 'number' },
          { name: 'classes', optional: true, type: 'string' }
        ],
        schema: [],
        props: []
      })
      expect(result.options).toEqual({ rows: 0 })
    })

    it('includes required schema fields with placeholder values', () => {
      const result = generateExample('NumberField', {
        options: [],
        schema: [
          { name: 'min', optional: false, type: 'number' },
          { name: 'max', optional: true, type: 'number' }
        ],
        props: []
      })
      expect(result.schema).toEqual({ min: 0 })
    })

    it('includes top-level props in the example using placeholders', () => {
      const result = generateExample('Html', {
        options: [],
        schema: [],
        props: [{ name: 'content', optional: false, type: 'string' }]
      })
      expect(result).toHaveProperty('content', '')
    })

    it('includes list as a top-level prop', () => {
      const result = generateExample('RadiosField', {
        options: [],
        schema: [],
        props: [{ name: 'list', optional: false, type: 'string' }]
      })
      expect(result).toHaveProperty('list', '')
    })

    it('omits options and schema keys when both are empty', () => {
      const result = generateExample('HiddenField', {
        options: [],
        schema: [],
        props: []
      })
      expect(result).not.toHaveProperty('options')
      expect(result).not.toHaveProperty('schema')
    })
  })

  describe('generatePageExample', () => {
    it('omits controller for default PageController', () => {
      const result = generatePageExample('PageController', [])
      expect(result).not.toHaveProperty('controller')
    })

    it('includes controller value for non-default controllers', () => {
      const result = generatePageExample('RepeatPageController', [])
      expect(result.controller).toBe('RepeatPageController')
    })

    it('uses the supplied examplePath', () => {
      const result = generatePageExample('StartPageController', [], '/start')
      expect(result.path).toBe('/start')
    })

    it('defaults to /page-path when examplePath is omitted', () => {
      const result = generatePageExample('PageController', [])
      expect(result.path).toBe('/page-path')
    })

    it('populates required unique props with placeholders using setNestedValue', () => {
      const result = generatePageExample('RepeatPageController', [
        { name: 'repeat.options.name', optional: false, type: 'string' },
        { name: 'repeat.schema.min', optional: true, type: 'number' }
      ])
      expect(result.repeat.options.name).toBe('')
      expect(result.repeat).not.toHaveProperty('schema')
    })

    it('injects exampleComponents into the example when provided', () => {
      const components = [
        {
          type: 'FileUploadField',
          name: 'upload',
          title: 'Upload a document',
          options: {},
          schema: {}
        }
      ]
      const result = generatePageExample(
        'FileUploadPageController',
        [],
        '/file-upload',
        components
      )
      expect(result.components).toEqual(components)
    })

    it('does not add components when exampleComponents is null', () => {
      const result = generatePageExample(
        'PageController',
        [],
        '/page-path',
        null
      )
      expect(result).not.toHaveProperty('components')
    })
  })

  describe('generatePageMd with preview', () => {
    it('includes preview import when previewSlug is provided', () => {
      const result = generatePageMd(
        'PageController',
        [],
        '/page-path',
        1,
        'page-controller'
      )
      expect(result).toContain(
        "import Preview from './_previews/page-controller.mdx'"
      )
    })

    it('includes ## Preview section and <Preview /> when previewSlug is provided', () => {
      const result = generatePageMd(
        'PageController',
        [],
        '/page-path',
        1,
        'page-controller'
      )
      expect(result).toContain('## Preview')
      expect(result).toContain('<Preview />')
    })

    it('places ## Preview before ## JSON definition', () => {
      const result = generatePageMd(
        'SummaryPageController',
        [],
        '/summary',
        1,
        'summary-page-controller'
      )
      const previewIdx = result.indexOf('## Preview')
      const jsonIdx = result.indexOf('## JSON definition')
      expect(previewIdx).toBeGreaterThan(-1)
      expect(previewIdx).toBeLessThan(jsonIdx)
    })

    it('omits import, ## Preview, and <Preview /> when previewSlug is absent', () => {
      const result = generatePageMd('PageController', [], '/page-path', 1)
      expect(result).not.toContain('import Preview')
      expect(result).not.toContain('## Preview')
      expect(result).not.toContain('<Preview />')
    })
  })

  describe('controllerLabel', () => {
    it('strips Controller suffix and formats words', () => {
      expect(controllerLabel('RepeatPageController')).toBe('Repeat Page')
      expect(controllerLabel('StartPageController')).toBe('Start Page')
      expect(controllerLabel('SummaryPageController')).toBe('Summary Page')
    })

    it('returns empty string for bare "Controller"', () => {
      expect(controllerLabel('Controller')).toBe('')
    })
  })

  describe('controllerSlug', () => {
    it('strips Controller suffix and converts to kebab-case', () => {
      expect(controllerSlug('RepeatPageController')).toBe('repeat-page')
      expect(controllerSlug('StartPageController')).toBe('start-page')
      expect(controllerSlug('FileUploadPageController')).toBe(
        'file-upload-page'
      )
    })
  })

  describe('deriveCategory', () => {
    it('returns category from parsedCategories when present', () => {
      expect(deriveCategory('RadiosField', { RadiosField: 'selection' })).toBe(
        'selection'
      )
    })

    it('returns "input" as the default category', () => {
      expect(deriveCategory('TextField', {})).toBe('input')
      expect(deriveCategory('PaymentField', {})).toBe('input')
      expect(deriveCategory('EastingNorthingField', {})).toBe('input')
    })
  })

  describe('generateComponentMd with preview', () => {
    const interfaceData = { options: [], schema: [], props: [] }

    it('includes preview import when slug and fixture are provided', () => {
      const result = generateComponentMd(
        'TextField',
        interfaceData,
        1,
        'text-field',
        { jsLevel: 3, render: () => '' }
      )
      expect(result).toContain(
        "import Preview from './_previews/text-field.mdx'"
      )
      expect(result).toContain('## Preview')
      expect(result).toContain('<Preview />')
    })

    it('omits preview section when no fixture is provided', () => {
      const result = generateComponentMd('TextField', interfaceData, 1)
      expect(result).not.toContain('import Preview')
      expect(result).not.toContain('## Preview')
    })
  })

  describe('generateComponentMd with componentSecrets', () => {
    const interfaceData = { options: [], schema: [], props: [] }

    it('renders a Required secrets section with blurb and table when secrets are defined', () => {
      const result = generateComponentMd('PaymentField', interfaceData, 1)
      expect(result).toContain('## Required secrets')
      expect(result).toContain('`getFormSecret`')
      expect(result).toContain('`payment-test-api-key`')
      expect(result).toContain('`payment-live-api-key`')
    })

    it('omits Required secrets section for components with no secrets', () => {
      const result = generateComponentMd('TextField', interfaceData, 1)
      expect(result).not.toContain('## Required secrets')
      expect(result).not.toContain('getFormSecret')
    })
  })

  describe('usesOption', () => {
    it('is true for a custom validation option that the component uses', () => {
      expect(usesOption('TextField', 'customValidationMessage')).toBe(true)
      expect(usesOption('RadiosField', 'customValidationMessages')).toBe(true)
    })

    it('is false for a custom validation option that the component ignores', () => {
      expect(usesOption('RadiosField', 'customValidationMessage')).toBe(false)
      expect(usesOption('LatLongField', 'customValidationMessages')).toBe(false)
    })

    it('is true for all other options', () => {
      expect(usesOption('LatLongField', 'classes')).toBe(true)
    })
  })

  describe('getJoiTypes', () => {
    const fixture = { jsLevel: 3, def: {}, model: null, payload: {} }

    /**
     * @param {object} description - the result of Joi describe()
     */
    function mockComponent(description) {
      createFixtureComponent.mockReturnValue({
        formSchema: { describe: () => description }
      })
    }

    it('gives the type of a field with one schema', () => {
      mockComponent({ type: 'string' })

      expect(getJoiTypes(fixture)).toEqual(['string'])
    })

    it('gives each type of the parts of a field once', () => {
      mockComponent({
        type: 'object',
        keys: {
          day: { type: 'number' },
          month: { type: 'number' },
          year: { type: 'number' }
        }
      })

      expect(getJoiTypes(fixture)).toEqual(['number'])
    })

    it('uses the first variant of a fixture with variants', () => {
      mockComponent({ type: 'string' })
      const variant = { label: 'First', def: {}, model: null, payload: {} }

      getJoiTypes({ jsLevel: 3, variants: [variant] })

      expect(createFixtureComponent).toHaveBeenCalledWith(variant)
    })
  })

  describe('escapeTableCell', () => {
    it('escapes a pipe', () => {
      expect(escapeTableCell('string | number')).toBe('string \\| number')
    })

    it('escapes a backslash before it escapes a pipe', () => {
      expect(escapeTableCell('a\\|b')).toBe('a\\\\\\|b')
    })
  })

  describe('getConstraintErrorCodes', () => {
    it('gives the codes of a constraint for the Joi type', () => {
      expect(getConstraintErrorCodes('max', ['string'])).toEqual(['string.max'])
      expect(getConstraintErrorCodes('precision', ['number'])).toEqual([
        'number.precision',
        'number.integer'
      ])
    })

    it('gives no codes for a constraint with none', () => {
      expect(getConstraintErrorCodes('minLength', ['number'])).toEqual([])
    })
  })

  describe('buildSchemaConstraintsSection', () => {
    const schema = [{ name: 'max', type: 'number', optional: true }]

    it('gives the error code of each constraint when there are Joi types', () => {
      const text = buildSchemaConstraintsSection(schema, ['string']).join('\n')

      expect(text).toContain('| Property | Type | Error code | Description |')
      expect(text).toContain('| `max` | `number` | `string.max` |')
    })

    it('has no error code column when there are no Joi types', () => {
      const text = buildSchemaConstraintsSection(schema, []).join('\n')

      expect(text).toContain('| Property | Type | Description |')
      expect(text).not.toContain('Error code')
    })
  })

  describe('buildCustomValidationMessagesSection', () => {
    it('names the Joi type and links to the Joi list of errors', () => {
      const text = buildCustomValidationMessagesSection('TextField', [
        'string'
      ]).join('\n')

      expect(text).toContain('## Custom validation messages')
      expect(text).toContain('a Joi `string` schema')
      expect(text).toContain('the `string.*` and `any.*` codes')
      expect(text).toMatch(
        /\(https:\/\/joi\.dev\/api\/\d+\.x\.x#list-of-errors\)/
      )
    })

    it('lists the codes that the engine gives for the component', () => {
      const text = buildCustomValidationMessagesSection('DatePartsField', [
        'number'
      ]).join('\n')

      expect(text).toContain('| `date.min` | The date is too early. |')
    })

    it('has no table of engine codes for a component with none', () => {
      const text = buildCustomValidationMessagesSection('TextField', [
        'string'
      ]).join('\n')

      expect(text).not.toContain('| Code | Description |')
    })
  })

  describe('generateComponentMd with custom validation options', () => {
    const interfaceData = {
      options: [
        { name: 'customValidationMessage', type: 'string', optional: true },
        { name: 'customValidationMessages', type: 'object', optional: true }
      ],
      schema: [],
      props: []
    }
    const fixture = { jsLevel: 3, def: {}, model: null, payload: {} }

    beforeEach(() => {
      createFixtureComponent.mockReturnValue({
        formSchema: { describe: () => ({ type: 'string' }) }
      })
    })

    it('shows both options and the Joi types for a component that uses both', () => {
      const result = generateComponentMd(
        'TextField',
        interfaceData,
        1,
        'text-field',
        fixture
      )

      expect(result).toContain('| `customValidationMessage` |')
      expect(result).toContain('| `customValidationMessages` |')
      expect(result).toContain('## Custom validation messages')
    })

    it('puts the custom validation messages after the schema constraints', () => {
      const result = generateComponentMd(
        'TextField',
        {
          ...interfaceData,
          schema: [{ name: 'max', type: 'number', optional: true }]
        },
        1,
        'text-field',
        fixture
      )

      expect(result.indexOf('## Schema constraints')).toBeGreaterThan(-1)
      expect(result.indexOf('## Custom validation messages')).toBeGreaterThan(
        result.indexOf('## Schema constraints')
      )
    })

    it('shows only the option that the component uses', () => {
      const result = generateComponentMd(
        'RadiosField',
        interfaceData,
        1,
        'radios-field',
        fixture
      )

      expect(result).not.toContain('| `customValidationMessage` |')
      expect(result).toContain('| `customValidationMessages` |')
    })

    it('shows neither option for a component that ignores both', () => {
      const result = generateComponentMd(
        'LatLongField',
        interfaceData,
        1,
        'lat-long-field',
        fixture
      )

      expect(result).not.toContain('customValidationMessage')
      expect(result).not.toContain('## Options')
    })
  })

  describe('buildJsNotice', () => {
    it('Level 1: renders a GOV.UK notification banner with banner structure', () => {
      const result = buildJsNotice(1, 'Notice text.')
      expect(result).toContain('govuk-notification-banner')
      expect(result).toContain('Warning')
      expect(result).toContain('Requires client-side JavaScript')
      expect(result).toContain('cannot be previewed here')
      expect(result).toContain('Notice text.')
      expect(result).toContain('view our demo form')
    })

    it('Level 1: wraps jsNotice strings in govuk-body paragraphs', () => {
      const result = buildJsNotice(1, 'Plain notice text.')
      expect(result).toContain(
        '<p className="govuk-body">Plain notice text.</p>'
      )
    })

    it('Level 1: emits inline HTML as-is within the paragraph', () => {
      const result = buildJsNotice(
        1,
        'See the <a className="govuk-link" href="https://example.com">pattern</a> for details.'
      )
      expect(result).toContain(
        '<a className="govuk-link" href="https://example.com">pattern</a>'
      )
    })

    it('Level 2: renders govuk-body paragraphs with demo link', () => {
      const result = buildJsNotice(
        2,
        'This component is progressively enhanced.'
      )
      expect(result).toContain(
        '<p className="govuk-body">This component is progressively enhanced.</p>'
      )
      expect(result).toContain('To see the full experience,')
      expect(result).toContain(
        `<a className="govuk-link" href="https://submit-form-to-defra.service.gov.uk/form/register-a-unicorn">view our demo form</a>`
      )
      expect(result).not.toContain('govuk-notification-banner')
    })

    it('Level 2: emits inline HTML as-is within the paragraph', () => {
      const result = buildJsNotice(
        2,
        'See the <a className="govuk-link" href="https://example.com">pattern</a> for details.'
      )
      expect(result).toContain(
        '<a className="govuk-link" href="https://example.com">pattern</a>'
      )
    })
  })

  describe('generateComponentMd with Level 1 fixture', () => {
    const interfaceData = { options: [], schema: [], props: [] }

    it('omits ## Preview heading and places banner above ## JSON definition for Level 1', () => {
      const fixture = { jsLevel: 1, jsNotice: 'Requires OS API credentials.' }
      const result = generateComponentMd(
        'GeospatialField',
        interfaceData,
        1,
        'geospatial-field',
        fixture
      )
      expect(result).not.toContain('## Preview')
      expect(result).toContain('Requires client-side JavaScript')
      expect(result).toContain('cannot be previewed here')
      expect(result).toContain('Requires OS API credentials.')
      expect(result.indexOf('Requires OS API credentials.')).toBeLessThan(
        result.indexOf('## JSON definition')
      )
    })

    it('does not emit <Preview /> or import statement for Level 1', () => {
      const fixture = { jsLevel: 1, jsNotice: 'Requires OS API credentials.' }
      const result = generateComponentMd(
        'GeospatialField',
        interfaceData,
        1,
        'geospatial-field',
        fixture
      )
      expect(result).not.toContain('<Preview />')
      expect(result).not.toContain('import Preview')
    })
  })

  describe('generateComponentMd with Level 2 fixture', () => {
    const interfaceData = { options: [], schema: [], props: [] }

    it('emits jsNotice text under ## Preview, before <Preview />', () => {
      const fixture = { jsLevel: 2, jsNotice: 'Progressively enhanced.' }
      const result = generateComponentMd(
        'TextField',
        interfaceData,
        1,
        'text-field',
        fixture
      )
      expect(result).toContain('## Preview')
      expect(result).not.toContain('govuk-notification-banner')
      expect(result).toContain('Progressively enhanced.')
      expect(result).toContain('<Preview />')
      expect(result.indexOf('Progressively enhanced.')).toBeLessThan(
        result.indexOf('<Preview />')
      )
    })

    it('still imports the preview partial for Level 2', () => {
      const fixture = { jsLevel: 2, jsNotice: 'Progressively enhanced.' }
      const result = generateComponentMd(
        'TextField',
        interfaceData,
        1,
        'text-field',
        fixture
      )
      expect(result).toContain(
        "import Preview from './_previews/text-field.mdx'"
      )
    })
  })
})
