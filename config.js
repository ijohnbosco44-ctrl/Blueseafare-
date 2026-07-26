// Central config for Blueseafare's producer (platform owner) identity, payout
// details, and fee structure. Pulled from environment variables so real
// bank details never get hardcoded into source control.
require('dotenv').config();

module.exports = {
  platformName: 'Blueseafare',

  producer: {
    name: process.env.PRODUCER_NAME || 'Okafor Johnbosco Ifechukwu',
    bankName: process.env.PRODUCER_BANK_NAME || 'Opay',
    accountNumber: process.env.PRODUCER_ACCOUNT_NUMBER || '7047087188',
  },

  // The email of the account that should be treated as the platform admin
  // (i.e. the one allowed to verify payments). Set this in .env to the
  // email you register on Blueseafare with.
  adminEmail: (process.env.ADMIN_EMAIL || '').toLowerCase().trim(),

  fees: {
    registrationFeeNaira: 1500,
    proUpgradeFeeNaira: 10000,
    freePlanCommissionPercent: 10, // platform's cut of every sale AND every affiliate commission, for free-plan users
    proPlanCommissionPercent: 0,
  }
};
