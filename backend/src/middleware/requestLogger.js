export default function requestLogger(request, response, next) {
  const startedAt = process.hrtime.bigint();
  const { method, path } = request;

  response.once('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    console.log(
      `${method} ${path} ${response.statusCode} ${durationMs.toFixed(2)}ms`,
    );
  });

  next();
}
