export const notFound = (req, res, next) => {
  res.status(404);
  next(new Error(`Route not found: ${req.originalUrl}`));
};

export const errorHandler = (err, req, res, _next) => {
  const statusCode = res.statusCode === 200 ? (err.statusCode || 500) : res.statusCode;
  const errors = err.errors
    ? Object.values(err.errors).map((error) => error.message)
    : undefined;

  res.status(statusCode).json({
    message: err.message || "Server error",
    errors,
    stack: process.env.NODE_ENV === "production" ? undefined : err.stack
  });
};
