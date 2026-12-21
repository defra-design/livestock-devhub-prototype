//
// For guidance on how to create routes see:
// https://prototype-kit.service.gov.uk/create-routes/
//

const govukPrototypeKit = require('govuk-prototype-kit')
const { randomBytes, scryptSync, timingSafeEqual } = require('node:crypto')
const luisApi = require('./assets/luis-api.json')
const router = govukPrototypeKit.requests.setupRouter()

router.get('/getting-started', (req, res) => {
  res.render('getting-started')
})

router.get('/prototype-index', (req, res) => {
  res.redirect('/')
})

router.get('/iteration-1', (req, res) => {
  res.redirect('/connect-to-our-apis')
})

const categoryOptions = [
  { value: 'livestock', text: 'Livestock' },
  { value: 'waste', text: 'Waste' }
]

const tagOptions = [
  { value: 'animal-registration', text: 'Animal registration' },
  { value: 'movements', text: 'Movements' },
  { value: 'public-beta', text: 'Public beta', classes: 'govuk-tag--yellow' },
  { value: 'receipt-of-waste', text: 'Receipt of waste' },
  { value: 'rest-api', text: 'REST API', classes: 'govuk-tag--blue' },
  { value: 'waste-tracking', text: 'Waste tracking' }
]

const apiCatalogue = [
  {
    name: 'Common Livestock Application - CLA API',
    href: '/apis/cla-public-ext',
    description: 'Submit, view, change and confirm electronic livestock movements using the Common Livestock Application - CLA. Access is restricted to registered users.',
    category: 'livestock',
    tags: ['rest-api', 'movements']
  },
  {
    name: 'Digital Waste Tracking Receipt API',
    href: '/apis/digital-waste-tracking-receipt',
    description: 'Report details of waste movements arriving at permitted or licensed waste receiving sites.',
    category: 'waste',
    tags: ['rest-api', 'public-beta', 'waste-tracking', 'receipt-of-waste']
  },
  {
    name: 'Livestock Unique Identification Service (LUIS) API',
    href: '/apis/luis',
    description: 'Allocates unique, official identification numbers for cattle, sheep, and goats in Great Britain.',
    category: 'livestock',
    tags: ['rest-api']
  },
  {
    name: 'Register an Animal API',
    href: '/apis/register-an-animal',
    description: 'API for registering animals with the Livestock Information Service.',
    category: 'livestock',
    tags: ['rest-api', 'animal-registration']
  }
]

router.get('/apis', (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
  const requestedCategories = Array.isArray(req.query.category) ? req.query.category : [req.query.category]
  const requestedTags = Array.isArray(req.query.tag) ? req.query.tag : [req.query.tag]
  const categories = [...new Set(requestedCategories.filter(category => categoryOptions.some(option => option.value === category)))]
  const legacyCategories = requestedCategories.filter(category => ['movements', 'animal-registration', 'waste-tracking'].includes(category))
  const tags = [...new Set([...requestedTags, ...legacyCategories].filter(tag => tagOptions.some(option => option.value === tag)))]
  const query = search.toLowerCase()
  const apis = apiCatalogue.filter(api => {
    const matchesSearch = `${api.name} ${api.description}`.toLowerCase().includes(query)
    const matchesCategory = !categories.length || categories.includes(api.category)
    const matchesTag = !tags.length || tags.some(tag => api.tags.includes(tag))
    return matchesSearch && matchesCategory && matchesTag
  })

  res.render('apis', {
    apis,
    search,
    categories,
    tags,
    categoryOptions: categoryOptions.map(option => ({ ...option, checked: categories.includes(option.value) })),
    tagOptions,
    tagFilterItems: tagOptions.map(option => ({ value: option.value, text: option.text, checked: tags.includes(option.value) }))
  })
})

router.get('/apis/cla-public-ext', (req, res) => {
  res.render('apis/cla-public-ext')
})

router.get('/apis/register-an-animal', (req, res) => {
  res.render('apis/register-an-animal')
})

function luisSchemaExample(schema) {
  if (schema.$ref) return luisSchemaExample(luisApi.components.schemas[schema.$ref.split('/').pop()])
  if (schema.allOf) return Object.assign({}, ...schema.allOf.map(luisSchemaExample))
  if (schema.properties) {
    return Object.fromEntries(Object.entries(schema.properties).map(([name, property]) => [name, luisSchemaExample(property)]))
  }
  if (schema.type === 'array') return [luisSchemaExample(schema.items)]
  if (schema.type === 'boolean') return true
  if (schema.type === 'integer' || schema.type === 'number') return 0
  return 'string'
}

const luisOperations = Object.entries(luisApi.paths).flatMap(([path, methods]) =>
  Object.entries(methods).map(([method, operation]) => ({
    path,
    method,
    operation,
    id: `${method}-${path.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase()}`,
    exampleBody: operation.requestBody && luisSchemaExample(operation.requestBody.content['application/json'].schema)
  }))
)

router.use('/apis/luis', (req, res, next) => {
  res.locals.luisOperations = luisOperations
  res.locals.luisVersion = luisApi.info.version
  next()
})

router.get('/apis/luis', (req, res) => {
  res.render('apis/luis', { luisPage: 'overview', luisTitle: 'LUIS Overview' })
})

const luisGuides = {
  'getting-started': 'Getting started',
  authentication: 'Authentication',
  examples: 'Examples'
}

router.get('/apis/luis/guides/:guide', (req, res, next) => {
  const title = luisGuides[req.params.guide]
  if (!Object.hasOwn(luisGuides, req.params.guide)) return next()
  res.render('apis/luis-guide', { luisPage: req.params.guide, luisTitle: title })
})

router.get('/apis/luis/reference', (req, res) => {
  res.render('apis/luis-reference-overview', { luisPage: 'reference', luisTitle: 'LUIS API', luisApi })
})

router.get('/apis/luis/reference/:group', (req, res, next) => {
  const groups = { api: 'Api', tags: 'Tags' }
  if (!Object.hasOwn(groups, req.params.group)) return next()
  const group = groups[req.params.group]
  const operations = luisOperations.filter(item => item.operation.tags.includes(group))
  res.render('apis/luis-reference', {
    luisPage: req.params.group,
    luisTitle: group,
    operations,
    schemas: luisApi.components.schemas
  })
})

router.get('/apis/digital-waste-tracking-receipt', (req, res) => {
  res.render('apis/digital-waste-tracking-receipt')
})

router.get('/apis/digital-waste-tracking-receipt/getting-started', (req, res) => {
  res.render('apis/digital-waste-tracking-getting-started')
})

router.get('/apis/digital-waste-tracking-receipt/code-reference', (req, res) => {
  res.render('apis/digital-waste-tracking-code-reference')
})

router.get('/apis/:slug', (req, res) => {
  res.status(404).render('api-not-found')
})

router.get('/api-documentation/docs/api', (req, res) => {
  res.redirect('/apis')
})

router.get('/api-documentation/docs/api/cla-public-ext', (req, res) => {
  res.redirect('/apis/cla-public-ext')
})

router.get('/sheep', (req, res) => {
  res.render('sheep')
})

router.get('/sheep/cla/movements', (req, res) => {
  res.render('movements')
})

router.get('/sheep/cla/movements/glossary', (req, res) => {
  res.render('glossary')
})

router.get('/documentation/api-authentication', (req, res) => {
  res.render('api-authentication')
})

router.get('/sheep/cla/api-authentication', (req, res) => {
  res.redirect('/documentation/api-authentication')
})

router.get('/sheep/cla/b2c-tokens', (req, res) => {
  res.render('b2c-tokens')
})

router.get('/documentation/tutorials', (req, res) => {
  res.render('tutorials')
})

router.get('/documentation/best-practices', (req, res) => {
  res.render('best-practices')
})

router.get('/documentation/terms-of-use', (req, res) => {
  res.render('terms-of-use')
})

const guidancePages = [
  'application-naming',
  'api-statuses',
  'reference-guide',
  'fraud-prevention',
  'testing',
  'authorisation/application-restricted-endpoints',
  'authorisation/credentials',
  'authorisation/open-access-endpoints',
  'authorisation/two-step-verification',
  'authorisation/user-restricted-endpoints',
  'terms-of-use/not-meeting-terms-of-use',
  'terms-of-use/what-you-can-expect-from-us',
  'testing/test-users-test-data-stateful-behaviour',
  'fraud-prevention/change-log',
  'income-tax-mtd-end-to-end-service-guide'
]
guidancePages.forEach(page => {
  router.get('/documentation/' + page, (req, res) => {
    res.render('guidance/' + page)
  })
})

router.get('/my-account', (req, res) => {
  res.render('my-account', { signedInUser: req.session.data._prototypeUser })
})

function renderAccountForm (res, creatingAccount, values = {}, errors = {}) {
  const errorList = Object.entries(errors).map(([field, text]) => ({
    href: `#${field}`,
    text
  }))
  res.status(errorList.length ? 400 : 200).render(creatingAccount ? 'create-account' : 'sign-in', {
    username: values.username === undefined ? 'Developer1' : values.username,
    password: errorList.length ? '' : 'T35T1pssdw',
    errors,
    errorList
  })
}

router.get('/sign-in', (req, res) => {
  if (req.session.data._prototypeUser) return res.redirect('/my-account')
  renderAccountForm(res, false)
})

router.get('/create-account', (req, res) => {
  renderAccountForm(res, true)
})

function accountFormValues (body) {
  return {
    username: typeof body._username === 'string' ? body._username.trim() : '',
    password: typeof body._password === 'string' ? body._password : ''
  }
}

function accountFormErrors (values, creatingAccount) {
  const errors = {}
  if (!values.username) errors.username = creatingAccount ? 'Enter a username' : 'Enter your username'
  if (!values.password) errors.password = creatingAccount ? 'Enter a password' : 'Enter your password'
  return errors
}

router.post('/sign-in', (req, res) => {
  const values = accountFormValues(req.body)
  const errors = accountFormErrors(values, false)
  if (Object.keys(errors).length) return renderAccountForm(res, false, values, errors)

  const account = req.session.data._prototypeAccount
  const matchesTestAccount = values.username === 'Developer1' && values.password === 'T35T1pssdw'
  const matchesCreatedAccount = account && values.username === account.username &&
    timingSafeEqual(scryptSync(values.password, account.salt, 64), Buffer.from(account.passwordHash, 'hex'))
  if (!matchesTestAccount && !matchesCreatedAccount) {
    return renderAccountForm(res, false, values, { username: 'Enter a valid username and password' })
  }

  req.session.data._prototypeUser = values.username
  res.redirect('/my-applications')
})

router.post('/create-account', (req, res) => {
  const values = accountFormValues(req.body)
  const errors = accountFormErrors(values, true)
  if (Object.keys(errors).length) return renderAccountForm(res, true, values, errors)

  const salt = randomBytes(16).toString('hex')
  req.session.data._prototypeAccount = {
    username: values.username,
    salt,
    passwordHash: scryptSync(values.password, salt, 64).toString('hex')
  }
  req.session.data._prototypeUser = values.username
  res.redirect('/my-applications')
})

router.post('/sign-out', (req, res) => {
  delete req.session.data._prototypeUser
  res.redirect('/my-account')
})

function requirePrototypeUser (req, res, next) {
  if (!req.session.data._prototypeUser) return res.redirect('/sign-in')
  next()
}

router.get('/my-applications', requirePrototypeUser, (req, res) => {
  const user = req.session.data._prototypeUser
  const applications = (req.session.data._prototypeApplications || [])
    .filter(application => application.user === user)
    .map(application => ({
      name: application.name,
      description: application.description || '',
      apis: apiCatalogue.filter(api => application.apis.includes(api.href))
    }))
  res.render('my-applications', { applications, signedInUser: user })
})

function renderCreateApplication (res, values = {}, errors = {}) {
  const selectedApis = values.apis || []
  const errorList = Object.entries(errors).map(([field, text]) => ({
    href: `#${field}`,
    text
  }))
  res.status(errorList.length ? 400 : 200).render('create-application', {
    applicationName: values.name || '',
    applicationDescription: values.description || '',
    apiOptions: apiCatalogue.map(api => ({
      value: api.href,
      text: api.name,
      checked: selectedApis.includes(api.href)
    })),
    errors,
    errorList
  })
}

router.get('/create-application', requirePrototypeUser, (req, res) => {
  renderCreateApplication(res)
})

router.post('/create-application', requirePrototypeUser, (req, res, next) => {
  const name = typeof req.body._applicationName === 'string' ? req.body._applicationName.trim() : ''
  const description = typeof req.body._applicationDescription === 'string' ? req.body._applicationDescription.trim() : ''
  const submittedApis = req.body._apis === undefined ? [] : [].concat(req.body._apis)
  const apis = [...new Set(submittedApis.filter(href => href !== '_unchecked'))]
  const errors = {}
  if (!name) errors['application-name'] = 'Enter an application name'
  if (!apis.length || apis.some(href => !apiCatalogue.some(api => api.href === href))) {
    errors.apis = 'Select at least one API from the list'
  }
  if (Object.keys(errors).length) return renderCreateApplication(res, { name, description, apis }, errors)

  if (!req.session.data._prototypeApplications) req.session.data._prototypeApplications = []
  req.session.data._prototypeApplications.push({ user: req.session.data._prototypeUser, name, description, apis })
  req.session.save(error => {
    if (error) return next(error)
    res.redirect('/my-applications')
  })
})

router.get('/my-apps-and-data', (req, res) => {
  res.redirect('/my-account')
})

router.get('/applications', (req, res) => {
  res.redirect('/my-account')
})

router.get('/applications/before-you-register-an-application', requirePrototypeUser, (req, res) => {
  res.render('applications/before-you-register-an-application')
})

router.get('/applications/how-to-develop-your-application', requirePrototypeUser, (req, res) => {
  res.render('applications/how-to-develop-your-application')
})

router.get('/applications/how-to-use-test-data', requirePrototypeUser, (req, res) => {
  res.render('applications/how-to-use-test-data')
})

router.get('/support', (req, res) => {
  res.render('support')
})
