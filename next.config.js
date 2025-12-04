/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    // Expose the API_KEY to the client-side code
    API_KEY: process.env.API_KEY,
  },
}

module.exports = nextConfig
