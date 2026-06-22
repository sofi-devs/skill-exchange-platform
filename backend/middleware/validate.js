const { validationResult } = require('express-validator');

// Runs after an array of express-validator checks; short-circuits with a
// 422 response listing every validation error if any check failed.
function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({
      message: 'Validation failed.',
      errors: errors.array().map((e) => ({ field: e.path, message: e.msg })),
    });
  }
  next();
}

module.exports = validate;
