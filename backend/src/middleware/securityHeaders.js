const headers = {
  'Content-Security-Policy': "default-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'Cross-Origin-Resource-Policy': 'same-site',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
};

export default function securityHeaders(_request, response, next) {
  for (const [name, value] of Object.entries(headers)) {
    response.setHeader(name, value);
  }
  next();
}
