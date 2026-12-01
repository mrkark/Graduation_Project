const { validationResult } = require('express-validator');
const { fail } = require('../utils/apiResponse');

function validateRequest(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    if (req.get('X-Client-Silent-Auth') === '1') {
      return res.status(200).json({
        success: false,
        status: 400,
        error: { message: 'Ошибка валидации данных', code: 'VALIDATION_ERROR', details: errors.array() },
      });
    }
    return fail(res, 400, 'Ошибка валидации данных', 'VALIDATION_ERROR', errors.array());
  }
  next();
}

module.exports = validateRequest;
