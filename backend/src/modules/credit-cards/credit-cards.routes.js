const { Router } = require('express');
const controller = require('./credit-cards.controller');
const validate = require('../../middlewares/validate.middleware');
const { validateId } = require('../../middlewares/params.middleware');
const schemas = require('./credit-cards.validator');

// Cartões (/api/credit-cards)
const cards = Router();
cards.param('id', validateId);
cards.get('/', validate(schemas.listCardsSchema, 'query'), controller.list);
cards.post('/', validate(schemas.createCardSchema), controller.create);
cards.get('/:id', controller.get);
cards.put('/:id', validate(schemas.updateCardSchema), controller.update);
cards.delete('/:id', controller.remove);
cards.get('/:id/invoices', controller.listInvoices);

// Faturas (/api/invoices)
const invoices = Router();
invoices.param('id', validateId);
invoices.get('/:id', controller.getInvoice);
invoices.patch('/:id/pay', validate(schemas.payInvoiceSchema), controller.payInvoice);

// Compras parceladas (/api/purchases)
const purchases = Router();
purchases.param('id', validateId);
purchases.get('/', validate(schemas.listPurchasesSchema, 'query'), controller.listPurchases);
purchases.post('/', validate(schemas.createPurchaseSchema), controller.createPurchase);
purchases.get('/:id', controller.getPurchase);
purchases.get('/:id/installments', controller.listInstallments);
purchases.delete('/:id', controller.cancelPurchase);

module.exports = { cards, invoices, purchases };
