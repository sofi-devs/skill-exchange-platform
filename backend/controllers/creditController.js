const CreditModel = require('../models/creditModel');
const UserModel = require('../models/userModel');

async function getHistory(req, res, next) {
  try {
    const transactions = await CreditModel.history(req.user.id);
    const user = await UserModel.findById(req.user.id);
    res.json({ balance: user.credits, transactions });
  } catch (err) {
    next(err);
  }
}

module.exports = { getHistory };
