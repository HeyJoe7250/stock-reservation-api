// The addresses of the local setup. Other addresses can come from the environment.
export const API = process.env.API_URL ?? 'http://localhost:8080'
export const REALM = process.env.JWT_ISSUER_URI ?? 'http://localhost:8081/realms/stock'
