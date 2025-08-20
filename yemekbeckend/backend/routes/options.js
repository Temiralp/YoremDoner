// routes/options.js
const express = require('express');
const router = express.Router();
const optionsController = require('../controllers/optionsController');

// Seçenek yönetimi routes
router.get('/options', optionsController.getAllOptions);
router.post('/options', optionsController.createOption);
router.put('/options/:id', optionsController.updateOption);
router.delete('/options/:id', optionsController.deleteOption);

// Seçenek değerleri routes
router.get('/option-values', optionsController.getAllOptionValues);
router.post('/option-values', optionsController.createOptionValue);
router.put('/option-values/:id', optionsController.updateOptionValue);
router.delete('/option-values/:id', optionsController.deleteOptionValue);

// Ürün-seçenek ilişkisi routes
router.get('/products/:id/options', optionsController.getProductOptions);
router.post('/products/:id/options', optionsController.assignOptionsToProduct);
router.delete('/products/:id/options/:optionId', optionsController.removeOptionFromProduct);

// Ekstra route'lar
router.get('/options/:id/values', optionsController.getOptionWithValues);

module.exports = router;