import { validationResult } from "express-validator";

const validate = (req, res, next) => {
  const result = validationResult(req);

  if (result.isEmpty()) {
    return next();
  }

  res.status(400);
  throw new Error(result.array().map((error) => error.msg).join(", "));
};

export default validate;
