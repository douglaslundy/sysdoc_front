// jest.config.js
const nextJest = require('next/jest')

const createJestConfig = nextJest({
  // Provide the path to your Next.js app to load next.config.js and .env files in your test environment
  dir: './',
})

// Add any custom config to be passed to Jest
const customJestConfig = {
  // Add more setup options before each test is run
  // setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  // if using TypeScript with a baseUrl set to the root directory then you need the below for alias' to work
  moduleDirectories: ['node_modules', '<rootDir>/'],
  testEnvironment: 'jest-environment-jsdom',
  moduleNameMapper: {
    '^lucide-react/dynamic$': '<rootDir>/tests/__mocks__/lucide-dynamic.js',
  },
}

// createJestConfig is exported this way to ensure that next/jest can load the Next.js config which is async
// next/jest não transforma node_modules; os pacotes ESM do tiptap precisam passar pelo SWC.
module.exports = async () => {
  const config = await createJestConfig(customJestConfig)()
  config.transformIgnorePatterns = ['/node_modules/(?!(@tiptap|prosemirror-[^/]+|orderedmap|rope-sequence|w3c-keyname|crelt|linkifyjs|markdown-it|entities|mdurl|uc\\.micro|punycode\\.js|linkify-it|lowlight|devlop|fast-equals)/)']
  return config
}
